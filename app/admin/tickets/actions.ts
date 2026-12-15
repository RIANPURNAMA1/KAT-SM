"use server";

import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { optStr, str, toInt } from "@/lib/utils";
import { createClaim, createQuotaPurchase, expireQuotas, reviewClaim } from "@/lib/services/ticket";

/** TICKET-001/002/003 */
export async function saveTicketType(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const id = toInt(fd.get("id"));
    const admin = await requireAction("ticket", id ? "update" : "create");
    const name = str(fd.get("name"));
    const normalPrice = toInt(fd.get("normalPrice"));
    const affiliatePrice = toInt(fd.get("affiliatePrice"));
    const stock = toInt(fd.get("stock"));
    if (name.length < 2) throw new Error("Nama jenis tiket wajib diisi.");
    if (normalPrice < 0 || affiliatePrice < 0) throw new Error("Harga tidak boleh negatif.");
    if (affiliatePrice > normalPrice) throw new Error("Harga khusus member tidak boleh melebihi harga normal.");
    if (stock < 0) throw new Error("Stok tidak boleh negatif.");
    if (id) {
      const before = await prisma.ticketType.findUniqueOrThrow({ where: { id } });
      if (stock < before.allocated + before.soldCentral) {
        throw new Error(`Stok minimal ${before.allocated + before.soldCentral} (sudah dialokasikan/terjual).`);
      }
      const after = await prisma.ticketType.update({ where: { id }, data: { name, normalPrice, affiliatePrice, stock } });
      await audit(admin, "TICKET_TYPE_UPDATED", "ticket", id, before, after);
    } else {
      const eventId = toInt(fd.get("eventId"));
      if (!eventId) throw new Error("Pilih event.");
      const t = await prisma.ticketType.create({ data: { eventId, name, normalPrice, affiliatePrice, stock } });
      await audit(admin, "TICKET_TYPE_CREATED", "ticket", t.id, null, t);
    }
    return { ok: true, message: "Jenis tiket tersimpan." };
  } catch (e) {
    return fail(e);
  }
}

export async function toggleTicketType(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("ticket", "update");
    const id = toInt(fd.get("id"));
    const before = await prisma.ticketType.findUniqueOrThrow({ where: { id } });
    await prisma.ticketType.update({ where: { id }, data: { isActive: !before.isActive } });
    await audit(admin, before.isActive ? "TICKET_TYPE_DEACTIVATED" : "TICKET_TYPE_ACTIVATED", "ticket", id, { isActive: before.isActive }, { isActive: !before.isActive });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** TICKET-004: catat pengajuan pembelian kuota affiliate. */
export async function requestQuota(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("ticket", "create");
    const { order } = await createQuotaPurchase(toInt(fd.get("affiliateId")), toInt(fd.get("ticketTypeId")), toInt(fd.get("quantity")), admin);
    return { ok: true, message: `Pengajuan kuota dibuat. Invoice ${order.orderNo} — kirim link /bayar/${order.orderNo} ke member. Kuota aktif setelah pembayaran diverifikasi.` };
  } catch (e) {
    return fail(e);
  }
}

/** TICKET-011 */
export async function runExpireQuotas(_: ActionState, __: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("ticket", "update");
    const { count, policy } = await expireQuotas(admin);
    return { ok: true, message: count ? `${count} kuota ditandai kedaluwarsa (kebijakan ${policy}).` : "Tidak ada kuota yang perlu dikedaluwarsakan." };
  } catch (e) {
    return fail(e);
  }
}

/** TICKET-009 */
export async function submitClaim(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("ticket", "create");
    const claim = await createClaim(toInt(fd.get("quotaId")), optStr(fd.get("note")), admin);
    return { ok: true, message: `Klaim Rp${claim.amount.toLocaleString("id-ID")} (${claim.salesCount} tiket) dibuat.` };
  } catch (e) {
    return fail(e);
  }
}

/** id klaim dari form: "ids" (gabungan per member & event, dipisah koma) atau satu "id". */
function claimIds(fd: FormData) {
  const raw = String(fd.get("ids") ?? fd.get("id") ?? "");
  const ids = [...new Set(raw.split(",").map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))];
  if (!ids.length) throw new Error("Klaim tidak valid.");
  return ids.slice(0, 200);
}

export async function approveClaim(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("ticket", "approve");
    const ids = claimIds(fd);
    for (const id of ids) await reviewClaim(id, true, optStr(fd.get("reason")), admin);
    return { ok: true, message: ids.length > 1 ? `${ids.length} klaim disetujui.` : undefined };
  } catch (e) {
    return fail(e);
  }
}

export async function rejectClaim(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("ticket", "reject");
    const ids = claimIds(fd);
    for (const id of ids) await reviewClaim(id, false, optStr(fd.get("reason")), admin);
    return { ok: true, message: ids.length > 1 ? `${ids.length} klaim ditolak.` : undefined };
  } catch (e) {
    return fail(e);
  }
}
