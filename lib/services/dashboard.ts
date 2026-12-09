import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import type { Period } from "../period";
import { getGlobalBalance } from "./wallet";

const range = (p: Period) => ({ gte: p.from, lt: p.to });

function prevPeriod(p: Period) {
  const len = p.to.getTime() - p.from.getTime();
  return { gte: new Date(p.from.getTime() - len), lt: p.from };
}

function pctChange(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return ((cur - prev) / prev) * 100;
}

/** Semua angka dashboard dihitung dari data transaksi & aktivitas aktual (DASH-001..015). */
export async function getDashboard(p: Period) {
  const paidIn = { status: "PAID" as const, paidAt: range(p) };
  const [
    totalAffiliates, pendingAffiliates, leads, leadsPrev, joined, transactions, revenueAgg, revenuePrevAgg,
    commissionAgg, wallet, activeEvents, ticketsAgg, products, recentOrders, followUpGroups,
  ] = await Promise.all([
    prisma.affiliate.count({ where: { status: "APPROVED" } }),
    prisma.affiliate.count({ where: { status: "PENDING" } }),
    prisma.lead.count({ where: { createdAt: range(p) } }),
    prisma.lead.count({ where: { createdAt: prevPeriod(p) } }),
    prisma.order.count({ where: { type: "PRODUCT", status: "PAID", joinedProgramAt: range(p) } }),
    prisma.order.count({ where: paidIn }),
    prisma.order.aggregate({ where: paidIn, _sum: { totalAmount: true } }),
    prisma.order.aggregate({ where: { status: "PAID", paidAt: prevPeriod(p) }, _sum: { totalAmount: true } }),
    prisma.commission.aggregate({ where: { status: "CREDITED", createdAt: range(p) }, _sum: { amount: true } }),
    getGlobalBalance(),
    prisma.event.count({ where: { status: "PUBLISHED", OR: [{ endAt: { gte: new Date() } }, { endAt: null, startAt: { gte: new Date(Date.now() - 86400_000) } }] } }),
    prisma.ticketSale.aggregate({ where: { createdAt: range(p) }, _sum: { quantity: true } }),
    prisma.product.findMany({ where: { status: "ACTIVE" }, orderBy: { id: "asc" } }),
    prisma.order.findMany({
      where: { status: { in: ["PAID", "PENDING_VERIFICATION", "PENDING_PAYMENT", "REFUNDED"] } },
      orderBy: { updatedAt: "desc" }, take: 6,
      include: { affiliate: { select: { name: true, code: true } }, product: { select: { code: true } }, ticketType: { select: { name: true } } },
    }),
    prisma.lead.groupBy({ by: ["followUpStatus"], where: { createdAt: range(p) }, _count: true }),
  ]);

  // Per produk: leads, join, revenue, klik
  const perProduct = await Promise.all(
    products.map(async (pr) => {
      const [l, j, rev, clicks, comm] = await Promise.all([
        prisma.lead.count({ where: { productId: pr.id, createdAt: range(p) } }),
        prisma.order.count({ where: { productId: pr.id, type: "PRODUCT", status: "PAID", paidAt: range(p) } }),
        prisma.order.aggregate({ where: { productId: pr.id, status: "PAID", paidAt: range(p) }, _sum: { totalAmount: true } }),
        prisma.referralVisit.count({ where: { productId: pr.id, isCounted: true, createdAt: range(p) } }),
        prisma.commission.aggregate({ where: { productId: pr.id, status: "CREDITED", createdAt: range(p) }, _sum: { amount: true } }),
      ]);
      return { id: pr.id, code: pr.code, name: pr.name, leads: l, joined: j, revenue: rev._sum.totalAmount ?? 0, clicks, commission: comm._sum.amount ?? 0 };
    }),
  );

  // Grafik bulanan 12 bulan terakhir (DASH-011/012) — selalu 12 bulan agar tren terlihat
  const since = new Date(Date.now() - 365 * 86400_000);
  const [salesMonthly, leadsMonthly] = await Promise.all([
    prisma.$queryRaw<{ ym: string; revenue: Prisma.Decimal; cnt: bigint }[]>`
      SELECT DATE_FORMAT(CONVERT_TZ(paidAt,'+00:00','+07:00'),'%Y-%m') ym, SUM(totalAmount) revenue, COUNT(*) cnt
      FROM orders WHERE status='PAID' AND paidAt >= ${since} GROUP BY ym ORDER BY ym`,
    prisma.$queryRaw<{ ym: string; cnt: bigint }[]>`
      SELECT DATE_FORMAT(CONVERT_TZ(createdAt,'+00:00','+07:00'),'%Y-%m') ym, COUNT(*) cnt
      FROM leads WHERE createdAt >= ${since} GROUP BY ym ORDER BY ym`,
  ]);
  const months: { key: string; label: string; revenue: number; sales: number; leads: number }[] = [];
  const nowW = new Date(Date.now() + 7 * 3600_000);
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(nowW.getUTCFullYear(), nowW.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const s = salesMonthly.find((r) => r.ym === key);
    const l = leadsMonthly.find((r) => r.ym === key);
    months.push({
      key,
      label: d.toLocaleDateString("id-ID", { month: "short", timeZone: "UTC" }),
      revenue: Number(s?.revenue ?? 0),
      sales: Number(s?.cnt ?? 0),
      leads: Number(l?.cnt ?? 0),
    });
  }

  // Heatmap aktivitas leads: hari × blok 3 jam (WIB) dalam periode
  const heat = await prisma.$queryRaw<{ dow: number; blk: number; cnt: bigint }[]>`
    SELECT DAYOFWEEK(CONVERT_TZ(createdAt,'+00:00','+07:00')) dow, FLOOR(HOUR(CONVERT_TZ(createdAt,'+00:00','+07:00'))/3) blk, COUNT(*) cnt
    FROM leads WHERE createdAt >= ${p.from} AND createdAt < ${p.to} GROUP BY dow, blk`;
  const heatmap = heat.map((h) => ({ dow: Number(h.dow), blk: Number(h.blk), cnt: Number(h.cnt) }));

  // Performa affiliate (DASH-013)
  const topRaw = await prisma.$queryRaw<{ id: number; name: string; code: string | null; city: string | null; sales: bigint; revenue: Prisma.Decimal; commission: Prisma.Decimal }[]>`
    SELECT a.id, a.name, a.code, a.city, COUNT(o.id) sales, COALESCE(SUM(o.totalAmount),0) revenue,
      COALESCE((SELECT SUM(c.amount) FROM commissions c WHERE c.affiliateId=a.id AND c.status='CREDITED' AND c.createdAt >= ${p.from} AND c.createdAt < ${p.to}),0) commission
    FROM affiliates a JOIN orders o ON o.affiliateId=a.id AND o.status='PAID' AND o.paidAt >= ${p.from} AND o.paidAt < ${p.to}
    GROUP BY a.id, a.name, a.code, a.city ORDER BY revenue DESC LIMIT 6`;
  const leadsByAff = await prisma.lead.groupBy({ by: ["affiliateId"], where: { createdAt: range(p), affiliateId: { in: topRaw.map((t) => t.id) } }, _count: true });
  const topAffiliates = topRaw.map((t) => ({
    id: t.id, name: t.name, code: t.code, city: t.city, sales: Number(t.sales), revenue: Number(t.revenue),
    commission: Number(t.commission), leads: leadsByAff.find((l) => l.affiliateId === t.id)?._count ?? 0,
  }));

  // Sebaran leads per kota (pengganti "growth by country")
  const byCity = await prisma.lead.groupBy({ by: ["city"], where: { createdAt: range(p) }, _count: true, orderBy: { _count: { city: "desc" } }, take: 6 });

  const revenue = revenueAgg._sum.totalAmount ?? 0;
  return {
    kpi: {
      totalAffiliates, pendingAffiliates, leads, leadsChange: pctChange(leads, leadsPrev), joined, transactions, revenue,
      revenueChange: pctChange(revenue, revenuePrevAgg._sum.totalAmount ?? 0),
      commission: commissionAgg._sum.amount ?? 0, walletAvailable: wallet.available, walletAllocated: wallet.allocated, walletSpent: wallet.spent,
      activeEvents, ticketsSold: ticketsAgg._sum.quantity ?? 0,
      conversion: leads === 0 ? null : joined / leads,
    },
    perProduct,
    months,
    heatmap,
    topAffiliates,
    followUp: followUpGroups.map((g) => ({ status: g.followUpStatus, count: g._count })),
    byCity: byCity.map((c) => ({ city: c.city ?? "Tidak diketahui", count: c._count })),
    recentOrders,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

/** Data tambahan untuk tata letak dashboard baru: tindakan prioritas, ringkasan order, jadwal, verifikasi. */
export async function getDashboardExtras(p: Period) {
  const now = new Date();
  const since = new Date(Date.now() - 365 * 86400_000);
  const [
    pendingAffiliates, pendingPayments, newLeads, pendingClaims, pendingQuota, orderStatus, spendMonthly,
    upcomingBp, upcomingEvents, latestPending,
  ] = await Promise.all([
    prisma.affiliate.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 1, select: { name: true } }).then(async (r) => ({ count: await prisma.affiliate.count({ where: { status: "PENDING" } }), first: r[0]?.name })),
    prisma.payment.aggregate({ where: { status: "PENDING_VERIFICATION" }, _count: true, _sum: { amount: true } }),
    prisma.lead.count({ where: { followUpStatus: "NEW" } }),
    prisma.ticketClaim.count({ where: { status: "PENDING" } }),
    prisma.ticketQuota.count({ where: { status: "PENDING_PAYMENT" } }),
    prisma.order.groupBy({ by: ["status"], where: { createdAt: range(p) }, _count: true, _sum: { totalAmount: true } }),
    prisma.$queryRaw<{ ym: string; spend: Prisma.Decimal }[]>`
      SELECT DATE_FORMAT(reportDate,'%Y-%m') ym, SUM(spend) spend FROM ad_reports WHERE reportDate >= ${since} GROUP BY ym`,
    prisma.bpSchedule.findMany({ where: { startAt: { gte: now }, status: "SCHEDULED" }, orderBy: { startAt: "asc" }, take: 3, include: { _count: { select: { bookings: true } } } }),
    prisma.event.findMany({ where: { startAt: { gte: now }, status: "PUBLISHED" }, orderBy: { startAt: "asc" }, take: 3 }),
    prisma.payment.findMany({ where: { status: "PENDING_VERIFICATION" }, orderBy: { createdAt: "asc" }, take: 3, include: { order: { select: { orderNo: true, customerName: true, type: true, product: { select: { code: true } } } } } }),
  ]);

  const schedule = [
    ...upcomingBp.map((b) => ({ kind: "Presentasi", id: b.id, title: b.title, at: b.startAt, where: b.isOnline ? (b.meetingUrl?.includes("zoom") ? "Zoom" : b.meetingUrl?.includes("meet") ? "Google Meet" : "Online") : b.location ?? "Offline", href: `/admin/presentations/${b.id}`, note: `${b._count.bookings}/${b.capacity} peserta` })),
    ...upcomingEvents.map((e) => ({ kind: "Event", id: e.id, title: e.name, at: e.startAt, where: e.location ?? "-", href: `/admin/events/${e.id}`, note: e.category.replace(/_/g, " ").toLowerCase() })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, 3);

  return {
    actions: {
      pendingAffiliates: pendingAffiliates.count, firstPendingAffiliate: pendingAffiliates.first,
      pendingPayments: pendingPayments._count, pendingPaymentsAmount: pendingPayments._sum.amount ?? 0,
      newLeads, pendingClaims, pendingQuota,
    },
    orderStatus: orderStatus.map((o) => ({ status: o.status, count: o._count, amount: o._sum.totalAmount ?? 0 })),
    spendMonthly: spendMonthly.map((s) => ({ ym: s.ym, spend: Number(s.spend) })),
    schedule,
    latestPending,
  };
}
