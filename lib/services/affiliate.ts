import { prisma, type Tx } from "../db";
import { formatAffiliateCode } from "../affiliate-code";

export const AFFILIATE_STATUS_LABEL: Record<string, string> = {
  PENDING: "Menunggu",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  SUSPENDED: "Ditangguhkan",
  INACTIVE: "Tidak Aktif",
};

/** AFF-006: kode member berurutan DSS00001, DSS00002, ... (5 digit), urutan lanjut dari angka tertinggi. */
export async function nextAffiliateCode(tx: Tx = prisma): Promise<string> {
  const rows = await tx.$queryRaw<{ n: bigint | number | null }[]>`
    SELECT MAX(CAST(SUBSTRING(code, 4) AS UNSIGNED)) AS n FROM affiliates WHERE code REGEXP '^(AFF|DSS)[0-9]+$'`;
  const n = Number(rows[0]?.n ?? 0) + 1;
  return formatAffiliateCode(n);
}

/** Statistik ringkas per affiliate (klik valid, leads, transaksi lunas, komisi). */
export async function affiliateStats(affiliateIds: number[]) {
  if (affiliateIds.length === 0) return new Map<number, { clicks: number; leads: number; paid: number; commission: number }>();
  const [clicks, leads, paid, comm] = await Promise.all([
    prisma.referralVisit.groupBy({ by: ["affiliateId"], where: { affiliateId: { in: affiliateIds }, isCounted: true }, _count: true }),
    prisma.lead.groupBy({ by: ["affiliateId"], where: { affiliateId: { in: affiliateIds } }, _count: true }),
    prisma.order.groupBy({ by: ["affiliateId"], where: { affiliateId: { in: affiliateIds }, status: "PAID" }, _count: true }),
    prisma.commission.groupBy({ by: ["affiliateId"], where: { affiliateId: { in: affiliateIds }, status: "CREDITED" }, _sum: { amount: true } }),
  ]);
  const m = new Map<number, { clicks: number; leads: number; paid: number; commission: number }>();
  for (const id of affiliateIds) m.set(id, { clicks: 0, leads: 0, paid: 0, commission: 0 });
  for (const r of clicks) m.get(r.affiliateId)!.clicks = r._count;
  for (const r of leads) if (r.affiliateId) m.get(r.affiliateId)!.leads = r._count;
  for (const r of paid) if (r.affiliateId) m.get(r.affiliateId)!.paid = r._count;
  for (const r of comm) m.get(r.affiliateId)!.commission = r._sum.amount ?? 0;
  return m;
}
