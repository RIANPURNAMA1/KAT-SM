"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { AffiliateStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { fail, type ActionState } from "@/lib/action";
import { normalizeWa, optStr, str, toInt } from "@/lib/utils";
import { ensureWallet } from "@/lib/services/wallet";
import { nextAffiliateCode } from "@/lib/services/affiliate";
import { sendAffiliateEmail } from "@/lib/mail";
import { sendAffiliateWa } from "@/lib/wa-notif";

/** Kabari affiliate lewat email & WhatsApp (bila diaktifkan di Pengaturan). Gagal kirim tidak membatalkan aksi. */
function notifyAffiliate(event: "approved" | "rejected", a: { name: string; email: string; whatsapp: string; code?: string | null }, reason?: string | null) {
  void sendAffiliateEmail(event, { name: a.name, email: a.email, code: a.code, reason });
  void sendAffiliateWa(event, { name: a.name, whatsapp: a.whatsapp, email: a.email, code: a.code, reason });
}

async function assignCodeAndApprove(affiliateId: number, actor: { id: number; name: string }, reason: string | null) {
  // Retry bila terjadi tabrakan kode unik saat approve bersamaan.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const a = await tx.affiliate.findUniqueOrThrow({ where: { id: affiliateId } });
        const code = a.code ?? (await nextAffiliateCode(tx));
        const updated = await tx.affiliate.update({
          where: { id: affiliateId },
          data: {
            status: "APPROVED", code, statusReason: reason, reviewedById: actor.id, reviewedAt: new Date(),
            joinedAt: a.joinedAt ?? new Date(),
          },
        });
        await ensureWallet(tx, affiliateId);
        await audit(actor, "AFFILIATE_APPROVED", "affiliate", affiliateId, { status: a.status, code: a.code }, { status: "APPROVED", code }, tx);
        await notify("AFFILIATE_REVIEWED", "Member disetujui", `${a.name} disetujui dengan kode ${code}.`, `/admin/affiliates/${affiliateId}`, tx);
        return updated;
      });
    } catch (e) {
      if (String(e).includes("Unique constraint") && attempt < 4) continue;
      throw e;
    }
  }
}

/** AFF-004 */
export async function approveAffiliate(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "approve");
    const id = toInt(fd.get("id"));
    const a = await prisma.affiliate.findUniqueOrThrow({ where: { id } });
    if (a.status !== "PENDING" && a.status !== "REJECTED") throw new Error("Hanya pendaftaran PENDING/REJECTED yang dapat disetujui.");
    const approved = await assignCodeAndApprove(id, actor, optStr(fd.get("reason")));
    if (approved) notifyAffiliate("approved", approved);
    return { ok: true, message: "Member disetujui." };
  } catch (e) { return fail(e); }
}

/** AFF-005 */
export async function rejectAffiliate(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "reject");
    const id = toInt(fd.get("id"));
    const reason = str(fd.get("reason"));
    if (!reason) throw new Error("Alasan penolakan wajib diisi.");
    const a = await prisma.affiliate.findUniqueOrThrow({ where: { id } });
    if (a.status !== "PENDING") throw new Error("Hanya pendaftaran PENDING yang dapat ditolak.");
    await prisma.$transaction(async (tx) => {
      await tx.affiliate.update({ where: { id }, data: { status: "REJECTED", statusReason: reason, reviewedById: actor.id, reviewedAt: new Date() } });
      await audit(actor, "AFFILIATE_REJECTED", "affiliate", id, { status: a.status }, { status: "REJECTED", reason }, tx);
      await notify("AFFILIATE_REVIEWED", "Member ditolak", `Pendaftaran ${a.name} ditolak: ${reason}`, `/admin/affiliates/${id}`, tx);
    });
    notifyAffiliate("rejected", a, reason);
    return { ok: true, message: "Pendaftaran ditolak." };
  } catch (e) { return fail(e); }
}

/** AFF-007: ubah status (APPROVED / SUSPENDED / INACTIVE) dengan alasan. */
export async function changeAffiliateStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const status = str(fd.get("status")) as AffiliateStatus;
    const reason = str(fd.get("reason"));
    if (!["APPROVED", "SUSPENDED", "INACTIVE"].includes(status)) throw new Error("Status tidak valid.");
    if (!reason) throw new Error("Alasan perubahan status wajib diisi.");
    const a = await prisma.affiliate.findUniqueOrThrow({ where: { id } });
    if (a.status === "PENDING" || a.status === "REJECTED") throw new Error("Gunakan tombol Setujui/Tolak untuk pendaftaran.");
    if (a.status === status) throw new Error("Status tidak berubah.");
    if (status === "APPROVED") {
      await assignCodeAndApprove(id, actor, reason);
    } else {
      await prisma.$transaction(async (tx) => {
        await tx.affiliate.update({ where: { id }, data: { status, statusReason: reason } });
        await audit(actor, status === "SUSPENDED" ? "AFFILIATE_SUSPENDED" : "AFFILIATE_DEACTIVATED", "affiliate", id, { status: a.status }, { status, reason }, tx);
      });
    }
    return { ok: true, message: "Status member diperbarui." };
  } catch (e) { return fail(e); }
}

function readProfile(fd: FormData) {
  const name = str(fd.get("name"));
  const whatsapp = normalizeWa(str(fd.get("whatsapp")));
  const email = str(fd.get("email")).toLowerCase();
  if (name.length < 3) throw new Error("Nama minimal 3 karakter.");
  if (whatsapp.length < 10 || whatsapp.length > 15) throw new Error("Nomor WhatsApp tidak valid.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email tidak valid.");
  const gender = str(fd.get("gender"));
  if (gender && gender !== "L" && gender !== "P") throw new Error("Jenis kelamin tidak valid.");
  const birthRaw = str(fd.get("birthDate"));
  let birthDate: Date | null = null;
  if (birthRaw) {
    birthDate = /^\d{4}-\d{2}-\d{2}$/.test(birthRaw) ? new Date(`${birthRaw}T00:00:00Z`) : null;
    if (!birthDate || Number.isNaN(birthDate.getTime()) || birthDate > new Date()) throw new Error("Tanggal lahir tidak valid.");
  }
  const relation = str(fd.get("emergencyRelation"));
  if (relation && !["Suami", "Istri", "Kerabat"].includes(relation)) throw new Error("Hubungan kontak emergency tidak valid.");
  const emergencyPhone = str(fd.get("emergencyPhone")) ? normalizeWa(str(fd.get("emergencyPhone"))) : null;
  if (emergencyPhone && (emergencyPhone.length < 10 || emergencyPhone.length > 15)) throw new Error("Nomor kontak emergency tidak valid.");
  return {
    name, whatsapp, email,
    gender: gender || null, birthDate,
    address: optStr(fd.get("address")), addressKorea: optStr(fd.get("addressKorea")),
    emergencyRelation: relation || null, emergencyPhone,
    enagicId: optStr(fd.get("enagicId")), sponsor: optStr(fd.get("sponsor")),
    notes: optStr(fd.get("notes")),
  };
}

async function assertNoDuplicate(whatsapp: string, email: string, exceptId?: number) {
  const dup = await prisma.affiliate.findFirst({
    where: {
      status: { in: ["PENDING", "APPROVED", "SUSPENDED"] },
      OR: [{ whatsapp }, { email }],
      ...(exceptId ? { NOT: { id: exceptId } } : {}),
    },
  });
  if (dup) throw new Error(`Nomor WhatsApp / email sudah terdaftar atas nama ${dup.name} (${dup.status}).`);
}

/** Admin menambah affiliate manual (langsung disetujui bila dicentang). */
export async function createAffiliate(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const data = readProfile(fd);
    await assertNoDuplicate(data.whatsapp, data.email);
    const a = await prisma.affiliate.create({ data: { ...data, agreedTerms: true } });
    await audit(actor, "AFFILIATE_CREATED", "affiliate", a.id, null, a);
    if (fd.get("approve") === "on") {
      const approved = await assignCodeAndApprove(a.id, actor, "Ditambahkan oleh admin");
      if (approved) notifyAffiliate("approved", approved);
    }
    return { ok: true, message: "Member ditambahkan." };
  } catch (e) { return fail(e); }
}

export async function updateAffiliate(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const data = readProfile(fd);
    await assertNoDuplicate(data.whatsapp, data.email, id);
    const before = await prisma.affiliate.findUniqueOrThrow({ where: { id } });
    const after = await prisma.affiliate.update({ where: { id }, data });
    await audit(actor, "AFFILIATE_UPDATED", "affiliate", id, before, after);
    return { ok: true, message: "Profil member disimpan." };
  } catch (e) { return fail(e); }
}

/** Admin mengatur ulang password login affiliate (mis. lupa password). Password tidak pernah dicatat di audit. */
export async function setAffiliatePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const password = String(fd.get("password") ?? "");
    if (password.length < 8) throw new Error("Password minimal 8 karakter.");
    if (password !== String(fd.get("password2") ?? "")) throw new Error("Konfirmasi password tidak sama.");
    const a = await prisma.affiliate.findUniqueOrThrow({ where: { id }, select: { id: true, email: true } });
    await prisma.affiliate.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
    await audit(actor, "AFFILIATE_PASSWORD_RESET", "affiliate", id);
    return { ok: true, message: `Password untuk ${a.email} berhasil diubah. Sampaikan password baru secara pribadi.` };
  } catch (e) { return fail(e); }
}

/** AFF-008 / PROD-007 */
export async function assignProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const affiliateId = toInt(fd.get("id"));
    const productId = toInt(fd.get("productId"));
    const product = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    await prisma.affiliateProduct.upsert({
      where: { affiliateId_productId: { affiliateId, productId } }, update: {}, create: { affiliateId, productId },
    });
    await audit(actor, "AFFILIATE_PRODUCT_ASSIGNED", "affiliate", affiliateId, null, { product: product.code });
    return { ok: true, message: `Produk ${product.code} ditetapkan.` };
  } catch (e) { return fail(e); }
}

export async function unassignProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const affiliateId = toInt(fd.get("id"));
    const productId = toInt(fd.get("productId"));
    await prisma.affiliateProduct.deleteMany({ where: { affiliateId, productId } });
    await audit(actor, "AFFILIATE_PRODUCT_UNASSIGNED", "affiliate", affiliateId, { productId }, null);
    return { ok: true, message: "Produk dilepas dari member." };
  } catch (e) { return fail(e); }
}

/**
 * Hapus member permanen. Hanya untuk member tanpa jejak keuangan: bila sudah ada komisi, riwayat saldo,
 * kuota/penjualan/klaim tiket, kampanye iklan, atau order lunas, penghapusan ditolak (gunakan Nonaktifkan),
 * karena data itu akan ikut terhapus (cascade) atau kehilangan pemiliknya.
 * Yang ikut terhapus: akses produk, kunjungan link, link promosi, progres video/kelas, dompet kosong.
 * Leads, order belum lunas, dan booking BP tetap ada tanpa pemilik (affiliateId = null).
 */
export async function deleteAffiliate(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "delete");
    const id = toInt(fd.get("id"));
    const a = await prisma.affiliate.findUniqueOrThrow({ where: { id } });
    const [commissions, ledger, quotas, sales, claims, campaigns, paidOrders] = await Promise.all([
      prisma.commission.count({ where: { affiliateId: id } }),
      prisma.walletLedger.count({ where: { wallet: { affiliateId: id } } }),
      prisma.ticketQuota.count({ where: { affiliateId: id } }),
      prisma.ticketSale.count({ where: { affiliateId: id } }),
      prisma.ticketClaim.count({ where: { affiliateId: id } }),
      prisma.adCampaign.count({ where: { affiliateId: id } }),
      prisma.order.count({ where: { affiliateId: id, status: "PAID" } }),
    ]);
    const blockers = [
      commissions && `${commissions} komisi`, ledger && `${ledger} riwayat saldo`, quotas && `${quotas} kuota tiket`,
      sales && `${sales} penjualan tiket`, claims && `${claims} klaim tiket`, campaigns && `${campaigns} kampanye iklan`, paidOrders && `${paidOrders} order lunas`,
    ].filter(Boolean);
    if (blockers.length) throw new Error(`Member ini tidak bisa dihapus karena sudah punya ${blockers.join(", ")}. Gunakan "Nonaktifkan" agar riwayat keuangannya tetap tersimpan.`);
    await prisma.$transaction(async (tx) => {
      await tx.affiliate.delete({ where: { id } });
      await audit(actor, "AFFILIATE_DELETED", "affiliate", id, { name: a.name, email: a.email, whatsapp: a.whatsapp, code: a.code, status: a.status }, null, tx);
    });
  } catch (e) { return fail(e); }
  redirect("/admin/affiliates");
}
