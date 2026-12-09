import { prisma, type Tx } from "../db";
import { postLedger } from "./wallet";
import { notify } from "../notify";
import { audit } from "../audit";

type Actor = { id: number; name: string } | null;

/**
 * COMM-001..007: hitung komisi otomatis untuk order PRODUCT yang sudah PAID.
 * Idempoten — constraint unik commissions.orderId menjamin tidak ada komisi ganda.
 */
export async function creditCommissionForOrder(tx: Tx, orderId: number, actor: Actor = null) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { product: true, commission: true, affiliate: true, lead: true },
  });
  if (!order) throw new Error("Order tidak ditemukan.");
  if (order.type !== "PRODUCT" || !order.product) return null;
  if (order.status !== "PAID") return null; // hanya transaksi valid
  if (!order.affiliateId || !order.affiliate) return null; // tanpa atribusi affiliate
  if (order.commission) return order.commission; // sudah pernah dihitung

  const p = order.product;
  const baseAmount = p.commissionBase === "GROSS" ? order.grossAmount : order.totalAmount;
  const percent = Number(p.commissionPercent);
  const amount = Math.floor((baseAmount * percent) / 100);
  if (amount <= 0) return null;

  const commission = await tx.commission.create({
    data: {
      orderId: order.id,
      affiliateId: order.affiliateId,
      productId: p.id,
      baseType: p.commissionBase,
      baseAmount,
      percent: p.commissionPercent, // snapshot: perubahan produk tidak memengaruhi transaksi lama
      amount,
      attributionRule: order.lead?.attributionRule ?? "FIRST_ELIGIBLE_TOUCH",
    },
  });

  await postLedger(tx, {
    affiliateId: order.affiliateId,
    productId: p.id,
    type: "COMMISSION_CREDIT",
    amount,
    commissionId: commission.id,
    note: `Komisi ${p.code} order ${order.orderNo} (${percent}% x ${baseAmount.toLocaleString("id-ID")})`,
    actor,
  });

  await audit(actor, "COMMISSION_CREDITED", "commission", commission.id, null, commission, tx);
  await notify(
    "COMMISSION",
    "Komisi diproses",
    `Komisi Rp${amount.toLocaleString("id-ID")} untuk ${order.affiliate.name} (${p.code}) masuk ke saldo iklan.`,
    `/admin/commissions`,
    tx,
  );
  return commission;
}

/** COMM-008: pembalikan komisi (mis. refund). */
export async function reverseCommission(tx: Tx, orderId: number, reason: string, actor: Actor) {
  const c = await tx.commission.findUnique({ where: { orderId } });
  if (!c || c.status === "REVERSED") return null;
  const updated = await tx.commission.update({
    where: { id: c.id },
    data: { status: "REVERSED", reversedAt: new Date(), reversalReason: reason },
  });
  await postLedger(tx, {
    affiliateId: c.affiliateId,
    productId: c.productId,
    type: "COMMISSION_REVERSAL",
    amount: c.amount,
    commissionId: c.id,
    note: `Pembalikan komisi: ${reason}`,
    actor,
  });
  await audit(actor, "COMMISSION_REVERSED", "commission", c.id, c, updated, tx);
  return updated;
}

export async function commissionSummary(where: { createdAt?: { gte: Date; lt: Date } } = {}) {
  const [credited, reversed] = await Promise.all([
    prisma.commission.aggregate({ where: { ...where, status: "CREDITED" }, _sum: { amount: true }, _count: true }),
    prisma.commission.aggregate({ where: { ...where, status: "REVERSED" }, _sum: { amount: true }, _count: true }),
  ]);
  return {
    credited: credited._sum.amount ?? 0,
    creditedCount: credited._count,
    reversed: reversed._sum.amount ?? 0,
    reversedCount: reversed._count,
  };
}
