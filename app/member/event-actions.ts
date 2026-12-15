"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { notify } from "@/lib/notify";
import { claimAllEventSaldo, claimEventSaldo, createQuotaPurchase, savePayout } from "@/lib/services/ticket";
import { readPayout } from "@/lib/payout";

export type EventActionState = { ok?: boolean; error?: string; message?: string } | null;

async function approvedAffiliate() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") throw new Error("Akun belum disetujui.");
  return aff;
}
const msg = (e: unknown): EventActionState => ({ ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan." });

/** Affiliate membeli kuota tiket event berbayar (harga affiliate). Lanjut ke halaman pembayaran. */
export async function buyTicketQuota(_: EventActionState, fd: FormData): Promise<EventActionState> {
  let orderNo: string;
  try {
    const aff = await approvedAffiliate();
    const ticketTypeId = Number(fd.get("ticketTypeId"));
    const quantity = Math.floor(Number(fd.get("quantity")));
    if (!Number.isInteger(ticketTypeId) || !(quantity >= 1 && quantity <= 500)) throw new Error("Jumlah tiket tidak valid.");
    const tt = await prisma.ticketType.findUnique({ where: { id: ticketTypeId }, include: { event: true } });
    if (!tt || !tt.isActive || tt.event.status !== "PUBLISHED") throw new Error("Tiket tidak tersedia.");
    if (!tt.event.isPaid && tt.normalPrice <= 0) throw new Error("Event ini gratis, tidak perlu membeli tiket.");
    if ((tt.event.endAt ?? tt.event.startAt) < new Date()) throw new Error("Event sudah berakhir.");
    const { order } = await createQuotaPurchase(aff.id, ticketTypeId, quantity, null);
    orderNo = order.orderNo;
    await notify("PAYMENT_VERIFY", "Pembelian tiket member baru", `${aff.name} membeli ${quantity} tiket "${tt.name}" (${order.orderNo}). Menunggu pembayaran.`, "/admin/payments?grup=tiket&status=ALL");
    revalidatePath(`/member/events/${tt.eventId}`);
  } catch (e) { return msg(e); }
  redirect(`/bayar/${orderNo}`);
}

/** Affiliate yang punya pembeli di waiting list membeli SISA tiket affiliate lain (diambil acak saat pembayaran disetujui). */
export async function buyPoolTickets(_: EventActionState, fd: FormData): Promise<EventActionState> {
  let orderNo: string;
  try {
    const aff = await approvedAffiliate();
    const ticketTypeId = Number(fd.get("ticketTypeId"));
    const quantity = Math.floor(Number(fd.get("quantity")));
    if (!Number.isInteger(ticketTypeId) || !(quantity >= 1 && quantity <= 500)) throw new Error("Jumlah tiket tidak valid.");
    const tt = await prisma.ticketType.findUnique({ where: { id: ticketTypeId }, include: { event: true } });
    if (!tt || !tt.isActive || tt.event.status !== "PUBLISHED") throw new Error("Tiket tidak tersedia.");
    const { order } = await createQuotaPurchase(aff.id, ticketTypeId, quantity, null, { fromPool: true });
    orderNo = order.orderNo;
    await notify("PAYMENT_VERIFY", "Pembelian sisa tiket member", `${aff.name} membeli ${quantity} tiket "${tt.name}" dari sisa tiket member lain (${order.orderNo}). Menunggu pembayaran.`, "/admin/payments?grup=tiket&status=ALL");
    revalidatePath(`/member/events/${tt.eventId}`);
  } catch (e) { return msg(e); }
  redirect(`/bayar/${orderNo}`);
}

/** Affiliate mengajukan klaim saldo event setelah event selesai. */
export async function claimSaldoEvent(_: EventActionState, fd: FormData): Promise<EventActionState> {
  try {
    const aff = await approvedAffiliate();
    const eventId = Number(fd.get("eventId"));
    // Rekening / e-wallet tujuan transfer wajib diisi; disimpan agar terisi otomatis di klaim berikutnya.
    await savePayout(aff.id, readPayout(fd));
    const made = await claimEventSaldo(aff.id, eventId);
    revalidatePath(`/member/events/${eventId}`);
    revalidatePath("/member");
    return { ok: true, message: `${made} klaim diajukan, menunggu persetujuan admin.` };
  } catch (e) { return msg(e); }
}

/** Klaim semua saldo event yang sudah bisa diklaim (tombol di dashboard). */
export async function claimAllSaldoEvent(_: EventActionState, fd: FormData): Promise<EventActionState> {
  try {
    const aff = await approvedAffiliate();
    await savePayout(aff.id, readPayout(fd));
    const made = await claimAllEventSaldo(aff.id);
    revalidatePath("/member/events");
    revalidatePath("/member");
    return { ok: true, message: `${made} klaim diajukan, menunggu persetujuan admin.` };
  } catch (e) { return msg(e); }
}
