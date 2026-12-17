"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { notify } from "@/lib/notify";
import { claimAllEventSaldo, claimEventSaldo, createQuotaPurchase, savePayout } from "@/lib/services/ticket";
import { readPayout } from "@/lib/payout";

export type EventActionState = { ok?: boolean; error?: string; message?: string } | null;

type T = Awaited<ReturnType<typeof getTranslations>>;

async function approvedAffiliate(t: T) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") throw new Error(t("notApproved"));
  return aff;
}
// Pesan galat dari service bersama (lib/services/ticket.ts, lib/payout.ts) berbahasa Indonesia dan juga dipakai admin;
// di sini dicocokkan polanya lalu diterjemahkan ke bahasa member. Pesan yang tidak dikenali tampil apa adanya.
const SERVICE_ERRORS: [RegExp, string][] = [
  [/^Jumlah tiket harus > 0\.$/, "qtyPositive"],
  [/^Hanya member berstatus APPROVED/, "onlyApproved"],
  [/^Jenis tiket tidak aktif\.$/, "typeInactive"],
  [/^Event tidak lagi menerima penjualan\.$/, "noLongerSelling"],
  [/^Event sudah berakhir\.$/, "eventEnded"],
  [/^Pembelian sisa tiket baru dibuka (?<when>.+)\.$/, "poolOpensAt"],
  [/^Anda belum punya pembeli di waiting list/, "noWaitlist"],
  [/^Jumlah melebihi waiting list Anda \((?<count>\d+) tiket\)\.$/, "exceedsWaitlist"],
  [/^Sisa tiket member lain tinggal (?<count>\d+)\.$/, "poolLeft"],
  [/^Stok pusat tidak cukup \(tersedia (?<count>\d+)\)\.$/, "centralShort"],
  [/^Masih ada klaim yang menunggu persetujuan/, "claimPending"],
  [/^Tidak ada penjualan yang belum diklaim\.$/, "noUnclaimedSales"],
  [/^Klaim sudah diproses sebelumnya\.$/, "claimProcessed"],
  [/^Event dibatalkan; hubungi admin/, "eventCancelled"],
  [/^Saldo event baru bisa diklaim setelah event selesai\.$/, "claimAfterEvent"],
  [/^Tidak ada saldo yang bisa diklaim untuk event ini\.$/, "noBalanceForEvent"],
  [/^Tidak ada klaim yang dibuat\.$/, "noClaimMade"],
  [/^Belum ada saldo event yang bisa diklaim/, "noBalanceYet"],
  [/^Pilih \/ tulis nama bank\.$/, "payoutBank"],
  [/^Pilih \/ tulis nama e-wallet\.$/, "payoutEwallet"],
  [/^Nomor rekening hanya angka/, "accountDigits"],
  [/^Nomor e-wallet hanya angka/, "ewalletDigits"],
  [/^Nama pemilik rekening wajib diisi\.$/, "holderRequired"]
];
function serviceError(message: string, t: T) {
  for (const [re, key] of SERVICE_ERRORS) {
    const m = re.exec(message);
    if (!m) continue;
    const g = m.groups ?? {};
    return t(`serviceErrors.${key}`, { when: g.when ?? "", count: Number(g.count ?? 0) });
  }
  return message;
}
const msg = (e: unknown, t: T): EventActionState => ({ ok: false, error: e instanceof Error ? serviceError(e.message, t) : t("generic") });

/** Affiliate membeli kuota tiket event berbayar (harga affiliate). Lanjut ke halaman pembayaran. */
export async function buyTicketQuota(_: EventActionState, fd: FormData): Promise<EventActionState> {
  const t = await getTranslations("events.actions");
  let orderNo: string;
  try {
    const aff = await approvedAffiliate(t);
    const ticketTypeId = Number(fd.get("ticketTypeId"));
    const quantity = Math.floor(Number(fd.get("quantity")));
    if (!Number.isInteger(ticketTypeId) || !(quantity >= 1 && quantity <= 500)) throw new Error(t("invalidQty"));
    const tt = await prisma.ticketType.findUnique({ where: { id: ticketTypeId }, include: { event: true } });
    if (!tt || !tt.isActive || tt.event.status !== "PUBLISHED") throw new Error(t("unavailable"));
    if (!tt.event.isPaid && tt.normalPrice <= 0) throw new Error(t("freeEvent"));
    if ((tt.event.endAt ?? tt.event.startAt) < new Date()) throw new Error(t("ended"));
    const { order } = await createQuotaPurchase(aff.id, ticketTypeId, quantity, null);
    orderNo = order.orderNo;
    await notify("PAYMENT_VERIFY", "Pembelian tiket member baru", `${aff.name} membeli ${quantity} tiket "${tt.name}" (${order.orderNo}). Menunggu pembayaran.`, "/admin/payments?grup=tiket&status=ALL");
    revalidatePath(`/member/events/${tt.eventId}`);
  } catch (e) { return msg(e, t); }
  redirect(`/bayar/${orderNo}`);
}

/** Affiliate yang punya pembeli di waiting list membeli SISA tiket affiliate lain (diambil acak saat pembayaran disetujui). */
export async function buyPoolTickets(_: EventActionState, fd: FormData): Promise<EventActionState> {
  const t = await getTranslations("events.actions");
  let orderNo: string;
  try {
    const aff = await approvedAffiliate(t);
    const ticketTypeId = Number(fd.get("ticketTypeId"));
    const quantity = Math.floor(Number(fd.get("quantity")));
    if (!Number.isInteger(ticketTypeId) || !(quantity >= 1 && quantity <= 500)) throw new Error(t("invalidQty"));
    const tt = await prisma.ticketType.findUnique({ where: { id: ticketTypeId }, include: { event: true } });
    if (!tt || !tt.isActive || tt.event.status !== "PUBLISHED") throw new Error(t("unavailable"));
    const { order } = await createQuotaPurchase(aff.id, ticketTypeId, quantity, null, { fromPool: true });
    orderNo = order.orderNo;
    await notify("PAYMENT_VERIFY", "Pembelian sisa tiket member", `${aff.name} membeli ${quantity} tiket "${tt.name}" dari sisa tiket member lain (${order.orderNo}). Menunggu pembayaran.`, "/admin/payments?grup=tiket&status=ALL");
    revalidatePath(`/member/events/${tt.eventId}`);
  } catch (e) { return msg(e, t); }
  redirect(`/bayar/${orderNo}`);
}

/** Affiliate mengajukan klaim saldo event setelah event selesai. */
export async function claimSaldoEvent(_: EventActionState, fd: FormData): Promise<EventActionState> {
  const t = await getTranslations("events.actions");
  try {
    const aff = await approvedAffiliate(t);
    const eventId = Number(fd.get("eventId"));
    // Rekening / e-wallet tujuan transfer wajib diisi; disimpan agar terisi otomatis di klaim berikutnya.
    await savePayout(aff.id, readPayout(fd));
    const made = await claimEventSaldo(aff.id, eventId);
    revalidatePath(`/member/events/${eventId}`);
    revalidatePath("/member");
    return { ok: true, message: t("claimSubmitted", { count: made }) };
  } catch (e) { return msg(e, t); }
}

/** Klaim semua saldo event yang sudah bisa diklaim (tombol di dashboard). */
export async function claimAllSaldoEvent(_: EventActionState, fd: FormData): Promise<EventActionState> {
  const t = await getTranslations("events.actions");
  try {
    const aff = await approvedAffiliate(t);
    await savePayout(aff.id, readPayout(fd));
    const made = await claimAllEventSaldo(aff.id);
    revalidatePath("/member/events");
    revalidatePath("/member");
    return { ok: true, message: t("claimSubmitted", { count: made }) };
  } catch (e) { return msg(e, t); }
}
