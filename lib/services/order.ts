import type { Prisma } from "@prisma/client";
import { OrderType } from "@prisma/client";
import { prisma, type Tx } from "../db";
import { randomCode } from "../utils";
import { creditCommissionForOrder, reverseCommission } from "./commission";
import { audit } from "../audit";
import { notify } from "../notify";

type Actor = { id: number; name: string } | null;

const PREFIX: Record<OrderType, string> = { PRODUCT: "ORD", TICKET_QUOTA: "TQ", TICKET: "TKT" };

export function newOrderNo(type: OrderType) {
  const d = new Date(Date.now() + 7 * 3600_000).toISOString().slice(2, 10).replace(/-/g, "");
  return `${PREFIX[type]}-${d}-${randomCode(5)}`;
}

export function newTicketCode() {
  return `T-${randomCode(8)}`;
}

/**
 * SALES-008 / PAY: tandai order PAID dan jalankan proses lanjutan sesuai jenis order.
 * Idempoten: pemanggilan kedua untuk order yang sudah PAID tidak melakukan apa-apa.
 */
export async function markOrderPaid(tx: Tx, orderId: number, actor: Actor) {
  // Kunci order agar tidak diproses dua kali secara bersamaan (PAY-007).
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Order tidak ditemukan.");
  if (order.status === "PAID") return order;
  if (order.status === "CANCELLED" || order.status === "REFUNDED") {
    throw new Error(`Order berstatus ${order.status}, tidak dapat ditandai lunas.`);
  }

  const now = new Date();
  const paid = await tx.order.update({ where: { id: orderId }, data: { status: "PAID", paidAt: now } });
  // Kabari admin setelah transaksi selesai; fungsi memastikan order memang PAID dan hanya mengirim sekali.
  setTimeout(() => { void import("../order-notif").then((m) => m.notifyAdminPaid(orderId)).catch(() => {}); }, 4000);

  if (order.type === "PRODUCT") {
    await tx.order.update({ where: { id: orderId }, data: { joinedProgramAt: now } });
    if (order.leadId) {
      await tx.lead.update({
        where: { id: order.leadId },
        data: { paymentStatus: "PAID", followUpStatus: "CONVERTED" },
      });
      await tx.leadActivity.create({
        data: { leadId: order.leadId, type: "PAYMENT", note: `Pembayaran order ${order.orderNo} valid — join program.`, actorName: actor?.name ?? "SYSTEM" },
      });
    }
    await creditCommissionForOrder(tx, orderId, actor);
  } else if (order.type === "TICKET_QUOTA") {
    await activateQuota(tx, orderId, actor);
  } else if (order.type === "TICKET") {
    await issueTickets(tx, orderId);
  }

  await audit(actor, "ORDER_PAID", "sales", order.id, { status: order.status }, { status: "PAID" }, tx);
  return paid;
}

/** TICKET-006: aktifkan kuota affiliate setelah pembayaran valid — stok pusat dikurangi secara atomik. */
async function activateQuota(tx: Tx, orderId: number, actor: Actor) {
  const quota = await tx.ticketQuota.findUnique({ where: { orderId }, include: { ticketType: true, affiliate: true } });
  if (!quota || quota.status !== "PENDING_PAYMENT") return;
  const n = await tx.$executeRaw`
    UPDATE ticket_types SET allocated = allocated + ${quota.quantity}
    WHERE id = ${quota.ticketTypeId} AND stock - allocated - soldCentral >= ${quota.quantity}`;
  if (n === 0) throw new Error("Stok tiket pusat tidak cukup untuk mengaktifkan kuota ini.");
  await tx.ticketQuota.update({ where: { id: quota.id }, data: { status: "ACTIVE", activatedAt: new Date() } });
  await audit(actor, "TICKET_QUOTA_ALLOCATED", "ticket", quota.id, null, { quantity: quota.quantity, affiliate: quota.affiliate.name }, tx);
}

/**
 * TICKET-007/008/012: terbitkan tiket. Jika order melalui affiliate, kuota affiliate dikurangi
 * secara atomik; bila kuota sudah habis, penjualan dialihkan ke stok pusat.
 */
async function issueTickets(tx: Tx, orderId: number) {
  const order = await tx.order.findUnique({ where: { id: orderId }, include: { ticketType: true } });
  if (!order || !order.ticketType) return;
  const qty = order.quantity;
  let channel: "AFFILIATE" | "CENTRAL" = "CENTRAL";
  let costPrice = 0;
  let quotaId: number | null = null;

  if (order.ticketQuotaId) {
    const n = await tx.$executeRaw`
      UPDATE ticket_quotas SET remaining = remaining - ${qty}
      WHERE id = ${order.ticketQuotaId} AND status = 'ACTIVE' AND remaining >= ${qty}`;
    if (n > 0) {
      channel = "AFFILIATE";
      quotaId = order.ticketQuotaId;
      const q = await tx.ticketQuota.findUniqueOrThrow({ where: { id: quotaId }, include: { affiliate: true } });
      costPrice = q.unitCost;
      if (q.remaining === 0) {
        await tx.ticketQuota.update({ where: { id: q.id }, data: { status: "EXHAUSTED" } });
        await notify("TICKET_SOLD_OUT", "Kuota tiket habis", `Kuota tiket ${q.affiliate.name} untuk ${order.ticketType.name} telah habis. Penjualan berikutnya diarahkan ke pusat.`, `/admin/tickets`, tx);
      }
    }
  }
  if (channel === "CENTRAL") {
    const n = await tx.$executeRaw`
      UPDATE ticket_types SET soldCentral = soldCentral + ${qty}
      WHERE id = ${order.ticketTypeId} AND stock - allocated - soldCentral >= ${qty}`;
    if (n === 0) throw new Error("Stok tiket habis.");
    const tt = await tx.ticketType.findUniqueOrThrow({ where: { id: order.ticketTypeId! } });
    if (tt.stock - tt.allocated - tt.soldCentral === 0) {
      await notify("TICKET_SOLD_OUT", "Stok tiket pusat habis", `Stok tiket ${tt.name} telah habis.`, `/admin/tickets`, tx);
    }
  }

  const margin = channel === "AFFILIATE" ? (order.unitPrice - costPrice) * qty : 0;
  const sale = await tx.ticketSale.create({
    data: {
      ticketCode: newTicketCode(),
      ticketTypeId: order.ticketTypeId!,
      ticketQuotaId: quotaId,
      affiliateId: channel === "AFFILIATE" ? order.affiliateId : null,
      orderId: order.id,
      channel,
      buyerName: order.customerName,
      buyerWhatsapp: order.customerWhatsapp,
      buyerEmail: order.customerEmail,
      quantity: qty,
      salePrice: order.unitPrice,
      costPrice,
      margin,
    },
  });
  for (let i = 0; i < qty; i++) {
    await tx.eventParticipant.create({
      data: {
        eventId: order.ticketType.eventId,
        name: order.customerName,
        whatsapp: order.customerWhatsapp,
        email: order.customerEmail,
        gender: order.customerGender,
        address: order.customerAddress,
        province: order.customerProvince,
        regency: order.customerRegency,
        motivation: order.customerMotivation,
        extra: (order.customerExtra ?? undefined) as Prisma.InputJsonValue | undefined,
        affiliateId: order.affiliateId,
        ticketCode: qty > 1 ? `${sale.ticketCode}-${i + 1}` : sale.ticketCode,
      },
    });
  }
}

/** SALES-009 */
export async function cancelOrder(tx: Tx, orderId: number, reason: string, actor: Actor) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.status === "PAID" || order.status === "REFUNDED") throw new Error("Order yang sudah lunas harus di-refund, bukan dibatalkan.");
  if (order.status === "CANCELLED") return order;
  const updated = await tx.order.update({
    where: { id: orderId },
    data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
  });
  await tx.payment.updateMany({ where: { orderId, status: { in: ["PENDING", "PENDING_VERIFICATION"] } }, data: { status: "FAILED" } });
  if (order.type === "TICKET_QUOTA") {
    await tx.ticketQuota.updateMany({ where: { orderId, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED" } });
  }
  if (order.leadId) {
    await tx.lead.update({ where: { id: order.leadId }, data: { paymentStatus: "FAILED" } });
  }
  await audit(actor, "ORDER_CANCELLED", "sales", orderId, order, updated, tx);
  return updated;
}

/** SALES-010 / PAY-009: refund + pembalikan komisi sesuai kebijakan. */
export async function refundOrder(tx: Tx, orderId: number, reason: string, actor: Actor) {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.status === "REFUNDED") return order;
  if (order.status !== "PAID") throw new Error("Hanya order lunas yang dapat di-refund.");
  const updated = await tx.order.update({
    where: { id: orderId },
    data: { status: "REFUNDED", refundedAt: new Date(), refundReason: reason },
  });
  await tx.payment.updateMany({ where: { orderId, status: "PAID" }, data: { status: "REFUNDED" } });
  if (order.leadId) {
    await tx.lead.update({ where: { id: order.leadId }, data: { paymentStatus: "REFUNDED" } });
    await tx.leadActivity.create({ data: { leadId: order.leadId, type: "PAYMENT", note: `Order ${order.orderNo} di-refund: ${reason}`, actorName: actor?.name ?? "SYSTEM" } });
  }
  await reverseCommission(tx, orderId, `Refund order ${order.orderNo}: ${reason}`, actor);
  await audit(actor, "ORDER_REFUNDED", "sales", orderId, { status: order.status }, { status: "REFUNDED", reason }, tx);
  return updated;
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu Bayar",
  PENDING_VERIFICATION: "Menunggu Verifikasi",
  PAID: "Lunas",
  CANCELLED: "Dibatalkan",
  FAILED: "Gagal",
  REFUNDED: "Refund",
};

export async function orderWithRelations(id: number) {
  return prisma.order.findUnique({
    where: { id },
    include: {
      lead: true, affiliate: true, product: true, ticketType: { include: { event: true } },
      payments: { orderBy: { createdAt: "desc" } }, commission: true, ticketSales: true, quotaPurchase: true,
    },
  });
}
