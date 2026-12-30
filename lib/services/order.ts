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
  // Tiket lunas: kabari member pemilik link (dibaca ulang setelah transaksi; pemilik bisa berubah dari waiting list).
  if (order.type === "TICKET") {
    setTimeout(() => { void import("../member-wa").then((m) => m.kabariTiketLunas(orderId)).catch(() => {}); }, 5000);
  }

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
  if (quota.fromPool) return activatePoolQuota(tx, quota, actor);
  const n = await tx.$executeRaw`
    UPDATE ticket_types SET allocated = allocated + ${quota.quantity}
    WHERE id = ${quota.ticketTypeId} AND stock - allocated - soldCentral >= ${quota.quantity}`;
  if (n === 0) throw new Error("Stok tiket pusat tidak cukup untuk mengaktifkan kuota ini.");
  await tx.ticketQuota.update({ where: { id: quota.id }, data: { status: "ACTIVE", activatedAt: new Date() } });
  await audit(actor, "TICKET_QUOTA_ALLOCATED", "ticket", quota.id, null, { quantity: quota.quantity, affiliate: quota.affiliate.name }, tx);
}

/**
 * Kuota hasil pembelian dari SISA TIKET affiliate lain. Tiket diambil ACAK dari kuota aktif affiliate lain
 * (bukan stok pusat): sisa mereka berkurang dan saldo mereka bertambah sebesar modal tiketnya (dicatat sebagai
 * penjualan lunas). Lalu pesanan waiting list milik pembeli dialihkan ke kuota barunya.
 */
async function activatePoolQuota(
  tx: Tx,
  quota: { id: number; affiliateId: number; ticketTypeId: number; quantity: number; unitCost: number; unitSellPrice: number; affiliate: { name: string; whatsapp: string; email: string } },
  actor: Actor,
) {
  const candidates = await tx.ticketQuota.findMany({
    where: { ticketTypeId: quota.ticketTypeId, status: "ACTIVE", remaining: { gt: 0 }, affiliateId: { not: quota.affiliateId } },
    select: { id: true, affiliateId: true, remaining: true, unitCost: true },
  });
  const total = candidates.reduce((a, c) => a + c.remaining, 0);
  if (total < quota.quantity) {
    throw new Error(`Sisa tiket member lain tinggal ${total}, tidak cukup untuk ${quota.quantity} tiket. Batalkan pesanan ini atau minta member membeli jumlah lebih kecil.`);
  }
  // Undian acak per tiket (Fisher-Yates parsial), jadi pemilik tiket tidak bisa dipilih.
  const units: number[] = [];
  candidates.forEach((c, i) => { for (let k = 0; k < c.remaining; k++) units.push(i); });
  const take = new Map<number, number>();
  for (let n = 0; n < quota.quantity; n++) {
    const j = n + Math.floor(Math.random() * (units.length - n));
    [units[n], units[j]] = [units[j], units[n]];
    take.set(units[n], (take.get(units[n]) ?? 0) + 1);
  }
  const now = new Date();
  for (const [idx, k] of take) {
    const src = candidates[idx];
    const done = await tx.$executeRaw`
      UPDATE ticket_quotas SET remaining = remaining - ${k}
      WHERE id = ${src.id} AND status = 'ACTIVE' AND remaining >= ${k}`;
    if (done === 0) throw new Error("Sisa tiket baru saja berubah. Coba setujui lagi.");
    const after = await tx.ticketQuota.findUniqueOrThrow({ where: { id: src.id }, select: { remaining: true } });
    if (after.remaining === 0) await tx.ticketQuota.update({ where: { id: src.id }, data: { status: "EXHAUSTED" } });
    // Catat sebagai penjualan lunas milik pemilik tiket: saldo (hasil penjualan) bertambah sebesar modalnya.
    const amount = src.unitCost * k;
    const order = await tx.order.create({
      data: {
        orderNo: newOrderNo("TICKET"), type: "TICKET", status: "PAID", paidAt: now,
        affiliateId: src.affiliateId, ticketTypeId: quota.ticketTypeId, ticketQuotaId: src.id,
        quantity: k, unitPrice: src.unitCost, grossAmount: amount, totalAmount: amount,
        customerName: `Dibeli member ${quota.affiliate.name}`, customerWhatsapp: quota.affiliate.whatsapp, customerEmail: quota.affiliate.email,
      },
    });
    await tx.ticketSale.create({
      data: {
        ticketCode: newTicketCode(), ticketTypeId: quota.ticketTypeId, ticketQuotaId: src.id, affiliateId: src.affiliateId, orderId: order.id,
        channel: "AFFILIATE", buyerName: `Dibeli member ${quota.affiliate.name}`, buyerWhatsapp: quota.affiliate.whatsapp, buyerEmail: quota.affiliate.email,
        quantity: k, salePrice: src.unitCost, costPrice: src.unitCost, margin: 0,
      },
    });
    await audit(actor, "TICKET_POOL_SOLD", "ticket", src.id, { remaining: src.remaining ?? null }, { sold: k, to: quota.affiliate.name, amount }, tx);
  }

  // Alihkan pesanan waiting list milik pembeli ke kuota barunya (paling lama dulu, selama kuota cukup).
  const waiting = await tx.order.findMany({
    where: { type: "TICKET", waitlistAffiliateId: quota.affiliateId, ticketTypeId: quota.ticketTypeId, ticketQuotaId: null, status: { notIn: ["CANCELLED", "FAILED", "REFUNDED"] } },
    orderBy: { createdAt: "asc" },
  });
  // Prioritas: yang SUDAH BAYAR dulu, lalu yang belum; di dalam kelompok yang sama paling lama daftar dulu.
  waiting.sort((a, b) => Number(b.status === "PAID") - Number(a.status === "PAID") || a.createdAt.getTime() - b.createdAt.getTime());
  let room = quota.quantity;
  for (const o of waiting) {
    if (o.quantity > room) continue;
    if (o.status === "PAID") {
      const sale = await tx.ticketSale.findFirst({ where: { orderId: o.id, channel: "CENTRAL" } });
      if (!sale) {
        // Sudah bayar tapi belum dapat tiket (stok pusat habis saat disetujui): terbitkan dari kuota baru.
        const ada = await tx.ticketSale.count({ where: { orderId: o.id } });
        if (ada > 0) continue;
        const full = await tx.order.update({
          where: { id: o.id }, data: { affiliateId: quota.affiliateId, ticketQuotaId: quota.id, quotaReserved: true }, include: { ticketType: true },
        });
        await buatTiket(tx, full, "AFFILIATE", quota.id, quota.unitCost);
        room -= o.quantity;
        continue;
      }
      await tx.ticketSale.update({
        where: { id: sale.id },
        data: { channel: "AFFILIATE", affiliateId: quota.affiliateId, ticketQuotaId: quota.id, costPrice: quota.unitCost, margin: (o.unitPrice - quota.unitCost) * o.quantity },
      });
      await tx.$executeRaw`UPDATE ticket_types SET soldCentral = soldCentral - ${o.quantity} WHERE id = ${o.ticketTypeId} AND soldCentral >= ${o.quantity}`;
      await tx.eventParticipant.updateMany({ where: { ticketCode: { startsWith: sale.ticketCode } }, data: { affiliateId: quota.affiliateId } });
    }
    // Slot langsung dikunci (juga untuk yang belum bayar) agar tidak direbut pembeli lain lewat link affiliate.
    await tx.order.update({ where: { id: o.id }, data: { affiliateId: quota.affiliateId, ticketQuotaId: quota.id, quotaReserved: true } });
    room -= o.quantity;
  }
  await tx.ticketQuota.update({
    where: { id: quota.id },
    data: { status: room === 0 ? "EXHAUSTED" : "ACTIVE", remaining: room, activatedAt: now },
  });
  await audit(actor, "TICKET_QUOTA_FROM_POOL", "ticket", quota.id, null, { quantity: quota.quantity, affiliate: quota.affiliate.name, waitlistMoved: quota.quantity - room }, tx);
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
    // Slot sudah dikunci (waiting list): jangan dikurangi lagi, cukup pastikan kuotanya masih milik affiliate.
    const n = order.quotaReserved
      ? await tx.ticketQuota.count({ where: { id: order.ticketQuotaId, status: { in: ["ACTIVE", "EXHAUSTED"] } } })
      : await tx.$executeRaw`
      UPDATE ticket_quotas SET remaining = remaining - ${qty}
      WHERE id = ${order.ticketQuotaId} AND status = 'ACTIVE' AND remaining >= ${qty}`;
    if (n > 0) {
      channel = "AFFILIATE";
      quotaId = order.ticketQuotaId;
      const q = await tx.ticketQuota.findUniqueOrThrow({ where: { id: quotaId }, include: { affiliate: true } });
      costPrice = q.unitCost;
      if (q.remaining === 0 && q.status === "ACTIVE") {
        await tx.ticketQuota.update({ where: { id: q.id }, data: { status: "EXHAUSTED" } });
        await notify("TICKET_SOLD_OUT", "Kuota tiket habis", `Kuota tiket ${q.affiliate.name} untuk ${order.ticketType.name} telah habis. Penjualan berikutnya diarahkan ke pusat.`, `/admin/tickets`, tx);
      }
    }
  }
  if (channel === "CENTRAL") {
    const n = await tx.$executeRaw`
      UPDATE ticket_types SET soldCentral = soldCentral + ${qty}
      WHERE id = ${order.ticketTypeId} AND stock - allocated - soldCentral >= ${qty}`;
    if (n === 0) {
      // Pembeli lewat link member: pembayaran tetap disetujui, pesanan masuk WAITING LIST member itu.
      // Tiket terbit otomatis saat member membeli sisa tiket (lihat activatePoolQuota).
      const waitAff = order.waitlistAffiliateId ?? (order.ticketQuotaId ? order.affiliateId : null);
      if (waitAff) {
        await tx.order.update({ where: { id: order.id }, data: { waitlistAffiliateId: waitAff, ticketQuotaId: null, quotaReserved: false } });
        const aff = await tx.affiliate.findUnique({ where: { id: waitAff }, select: { name: true } });
        await notify("TICKET_SOLD_OUT", "Pembeli masuk waiting list", `Stok tiket ${order.ticketType.name} habis. ${order.customerName} (${order.orderNo}) sudah bayar dan masuk waiting list ${aff?.name ?? "member"}.`, `/admin/tickets`, tx);
        return;
      }
      throw new Error("Stok tiket pusat habis. Tambah stok tiket di menu Tiket, lalu setujui lagi.");
    }
    const tt = await tx.ticketType.findUniqueOrThrow({ where: { id: order.ticketTypeId! } });
    if (tt.stock - tt.allocated - tt.soldCentral === 0) {
      await notify("TICKET_SOLD_OUT", "Stok tiket pusat habis", `Stok tiket ${tt.name} telah habis.`, `/admin/tickets`, tx);
    }
  }

  await buatTiket(tx, order, channel, quotaId, costPrice);
}

/** Buat penjualan tiket + data peserta untuk order yang sudah lunas. */
async function buatTiket(
  tx: Tx,
  order: Prisma.OrderGetPayload<{ include: { ticketType: true } }>,
  channel: "AFFILIATE" | "CENTRAL",
  quotaId: number | null,
  costPrice: number,
) {
  if (!order.ticketType) return;
  const qty = order.quantity;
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
  if (order.type === "TICKET" && order.quotaReserved && order.ticketQuotaId) {
    // Slot yang dikunci untuk pesanan waiting list dikembalikan ke sisa kuota affiliate.
    await tx.$executeRaw`UPDATE ticket_quotas SET remaining = remaining + ${order.quantity}, status = IF(status = 'EXHAUSTED', 'ACTIVE', status) WHERE id = ${order.ticketQuotaId} AND status IN ('ACTIVE','EXHAUSTED')`;
    await tx.order.update({ where: { id: orderId }, data: { quotaReserved: false } });
  }
  if (order.leadId) {
    await tx.lead.update({ where: { id: order.leadId }, data: { paymentStatus: "FAILED" } });
  }
  await audit(actor, "ORDER_CANCELLED", "sales", orderId, order, updated, tx);
  return updated;
}

/** Tiket yang di-refund: peserta yang belum hadir dibatalkan, tiketnya kembali ke stok pusat atau kuota member. */
async function tarikTiket(tx: Tx, order: { id: number; customerName: string }) {
  for (const s of await tx.ticketSale.findMany({ where: { orderId: order.id } })) {
    const kode = { OR: [{ ticketCode: s.ticketCode }, { ticketCode: { startsWith: `${s.ticketCode}-` } }] };
    await tx.eventParticipant.updateMany({ where: { ...kode, status: "REGISTERED" }, data: { status: "CANCELLED" } });
    // Yang sudah hadir memakai tiketnya. Jual-beli sisa tiket antar member: tiketnya sudah berada di kuota pembeli.
    const kembali = s.quantity - (await tx.eventParticipant.count({ where: { ...kode, status: "ATTENDED" } }));
    if (kembali <= 0 || order.customerName.startsWith("Dibeli member ")) continue;
    if (s.channel === "CENTRAL") {
      await tx.$executeRaw`UPDATE ticket_types SET soldCentral = soldCentral - ${kembali} WHERE id = ${s.ticketTypeId} AND soldCentral >= ${kembali}`;
    } else if (s.ticketQuotaId) {
      await tx.$executeRaw`UPDATE ticket_quotas SET remaining = remaining + ${kembali}, status = IF(status = 'EXHAUSTED', 'ACTIVE', status) WHERE id = ${s.ticketQuotaId} AND status IN ('ACTIVE','EXHAUSTED')`;
    }
  }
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
  if (order.type === "TICKET") await tarikTiket(tx, order);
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
