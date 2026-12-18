import { prisma } from "../db";
import { bdkConfigured, bdkHarga, bdkMatching } from "../bdk";
import { adMetrics, sumReports } from "@/app/admin/ads/metrics";

const DAYS = 30;
const WIB = 7 * 3600_000;
const dayKey = (d: Date) => new Date(d.getTime() + WIB).toISOString().slice(0, 10);

/** Semua data analitik satu affiliate, dikelompokkan sesuai menu portal. */
export async function affiliateAnalytics(affiliateId: number) {
  const since = new Date(Date.now() - (DAYS - 1) * 86400_000);
  since.setHours(0, 0, 0, 0);
  const now = new Date();

  const [
    visits, leads0, orders0, commissions, links, myProducts,
    campaigns, events, participants, ticketSales, ticketQuotas, ticketClaims,
    promo, bankSetting,
  ] = await Promise.all([
    prisma.referralVisit.findMany({
      where: { affiliateId, isCounted: true },
      select: { createdAt: true, productId: true, utmSource: true, deviceCategory: true },
    }),
    prisma.lead.findMany({
      where: { affiliateId },
      select: { createdAt: true, productId: true, followUpStatus: true, paymentStatus: true },
    }),
    prisma.order.findMany({
      where: { affiliateId, status: "PAID", type: "PRODUCT" },
      select: { productId: true, totalAmount: true, paidAt: true, createdAt: true },
    }),
    prisma.commission.findMany({
      where: { affiliateId, status: "CREDITED" },
      select: { productId: true, amount: true, createdAt: true },
    }),
    prisma.affiliateLink.findMany({ where: { affiliateId }, select: { source: true, label: true, productId: true } }),
    prisma.affiliateProduct.findMany({
      where: { affiliateId },
      select: { product: { select: { id: true, code: true, name: true, status: true } } },
    }),
    prisma.adCampaign.findMany({
      where: { affiliateId },
      select: { id: true, name: true, status: true, budget: true, reports: { select: { reportDate: true, impressions: true, reach: true, clicks: true, spend: true, leads: true, conversions: true, revenue: true } } },
    }),
    prisma.event.findMany({ where: { status: "PUBLISHED" }, select: { id: true, startAt: true, endAt: true, isPaid: true } }),
    prisma.eventParticipant.findMany({ where: { affiliateId, status: { not: "CANCELLED" } }, select: { eventId: true, status: true } }),
    prisma.ticketSale.findMany({ where: { affiliateId }, select: { quantity: true, salePrice: true, margin: true } }),
    prisma.ticketQuota.findMany({ where: { affiliateId, status: { in: ["ACTIVE", "EXHAUSTED"] } }, select: { quantity: true, remaining: true } }),
    prisma.ticketClaim.findMany({ where: { affiliateId }, select: { status: true, amount: true } }),
    prisma.promoMaterial.groupBy({ by: ["kind"], where: { isActive: true }, _count: true }),
    prisma.setting.findUnique({ where: { key: "content_bank_telegram_url" } }),
  ]);

  // Program BDK: pendaftar & status bayar tinggal di sistem BDK (bukan tabel lead/order lokal).
  // Leads = semua pendaftar yang dibawa affiliate; transaksi lunas = yang akses aktif (omzet = jumlah lunas × harga BDK).
  let leads = leads0;
  let orders = orders0;
  const bdkProd = myProducts.find((p) => p.product.code === "BDK")?.product;
  if (bdkProd && bdkConfigured()) {
    try {
      const [aff, contacts, harga] = await Promise.all([
        prisma.affiliate.findUnique({ where: { id: affiliateId }, select: { code: true } }),
        prisma.lead.findMany({ where: { affiliateId, productId: bdkProd.id }, select: { whatsapp: true, email: true, source: true } }),
        bdkHarga(),
      ]);
      const rows = await bdkMatching(aff?.code ?? null, contacts);
      leads = [
        ...leads0.filter((l) => l.productId !== bdkProd.id),
        ...rows.map((r) => ({ createdAt: r.createdAt, productId: bdkProd.id, followUpStatus: "NEW", paymentStatus: r.bayar === "AKTIF" ? "PAID" : "UNPAID" }) as (typeof leads0)[number]),
      ];
      orders = [
        ...orders0.filter((o) => o.productId !== bdkProd.id),
        ...rows.filter((r) => r.bayar === "AKTIF").map((r) => ({ productId: bdkProd.id, totalAmount: harga, paidAt: r.createdAt, createdAt: r.createdAt }) as (typeof orders0)[number]),
      ];
    } catch (e) { console.error("[affiliate-analytics bdk]", e); }
  }

  // ---- tren harian 30 hari (klik, leads, transaksi lunas)
  const trendMap = new Map<string, { date: string; label: string; clicks: number; leads: number; paid: number }>();
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(since.getTime() + i * 86400_000);
    const k = dayKey(d);
    trendMap.set(k, { date: k, label: `${k.slice(8, 10)}/${k.slice(5, 7)}`, clicks: 0, leads: 0, paid: 0 });
  }
  for (const v of visits) { const r = trendMap.get(dayKey(v.createdAt)); if (r) r.clicks++; }
  for (const l of leads) { const r = trendMap.get(dayKey(l.createdAt)); if (r) r.leads++; }
  for (const o of orders) { const r = trendMap.get(dayKey(o.paidAt ?? o.createdAt)); if (r) r.paid++; }
  const trend = [...trendMap.values()];
  const last30 = trend.reduce((a, t) => ({ clicks: a.clicks + t.clicks, leads: a.leads + t.leads, paid: a.paid + t.paid }), { clicks: 0, leads: 0, paid: 0 });

  // ---- funnel total
  const totalClicks = visits.length;
  const totalLeads = leads.length;
  const totalPaid = orders.length;
  const revenue = orders.reduce((a, o) => a + o.totalAmount, 0);
  const commissionTotal = commissions.reduce((a, c) => a + c.amount, 0);
  const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);

  // ---- per program
  const programs = myProducts.map(({ product: p }) => {
    const c = visits.filter((v) => v.productId === p.id).length;
    const l = leads.filter((x) => x.productId === p.id).length;
    const pd = orders.filter((o) => o.productId === p.id).length;
    const cm = commissions.filter((x) => x.productId === p.id).reduce((a, x) => a + x.amount, 0);
    return { id: p.id, code: p.code, name: p.name, clicks: c, leads: l, paid: pd, commission: cm, conversion: pct(pd, l) };
  }).sort((a, b) => b.commission - a.commission || b.leads - a.leads);

  // ---- performa per event: pembeli tiket lewat link affiliate (leads), yang lunas, dan margin
  const [evOrders, evSales] = await Promise.all([
    prisma.order.findMany({
      where: { affiliateId, type: "TICKET", status: { notIn: ["CANCELLED", "FAILED"] } },
      select: { status: true, ticketType: { select: { eventId: true } } },
    }),
    prisma.ticketSale.findMany({ where: { affiliateId }, select: { margin: true, ticketType: { select: { eventId: true } } } }),
  ]);
  const evMap = new Map<number, { id: number; name: string; leads: number; paid: number; commission: number }>();
  const evRow = (id: number) => { let r = evMap.get(id); if (!r) { r = { id, name: `Event #${id}`, leads: 0, paid: 0, commission: 0 }; evMap.set(id, r); } return r; };
  for (const o of evOrders) if (o.ticketType) { const r = evRow(o.ticketType.eventId); r.leads++; if (o.status === "PAID") r.paid++; }
  for (const t of evSales) evRow(t.ticketType.eventId).commission += t.margin;
  if (evMap.size) for (const e of await prisma.event.findMany({ where: { id: { in: [...evMap.keys()] } }, select: { id: true, name: true } })) evMap.get(e.id)!.name = e.name;
  const eventPerf = [...evMap.values()].map((r) => ({ ...r, conversion: pct(r.paid, r.leads) })).sort((a, b) => b.leads - a.leads);

  // ---- sumber trafik & perangkat
  const bySource = new Map<string, number>();
  const byDevice = new Map<string, number>();
  for (const v of visits) {
    const s = v.utmSource?.trim() || "Langsung";
    bySource.set(s, (bySource.get(s) ?? 0) + 1);
    const d = v.deviceCategory?.trim() || "Lainnya";
    byDevice.set(d, (byDevice.get(d) ?? 0) + 1);
  }
  const sources = [...bySource.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 6);
  const devices = [...byDevice.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  // ---- status leads (follow up)
  const byFollow = new Map<string, number>();
  for (const l of leads) byFollow.set(l.followUpStatus, (byFollow.get(l.followUpStatus) ?? 0) + 1);

  // ---- laporan iklan
  const allReports = campaigns.flatMap((c) => c.reports);
  const adTotals = sumReports(allReports);
  const ad = {
    totals: adTotals,
    metrics: adMetrics(adTotals),
    campaignCount: campaigns.length,
    activeCount: campaigns.filter((c) => c.status === "ACTIVE").length,
    budget: campaigns.reduce((a, c) => a + c.budget, 0),
    daily: (() => {
      const m = new Map<string, { label: string; spend: number; leads: number }>();
      for (const [k] of trendMap) m.set(k, { label: `${k.slice(8, 10)}/${k.slice(5, 7)}`, spend: 0, leads: 0 });
      for (const r of allReports) { const x = m.get(dayKey(r.reportDate)); if (x) { x.spend += r.spend; x.leads += r.leads; } }
      return [...m.values()];
    })(),
    top: campaigns
      .map((c) => { const t = sumReports(c.reports); return { id: c.id, name: c.name, status: c.status, spend: t.spend, leads: t.leads, cpl: adMetrics(t).cpl, roas: adMetrics(t).roas }; })
      .sort((a, b) => b.leads - a.leads).slice(0, 5),
  };

  // ---- event mendunia
  const upcomingEvents = events.filter((e) => (e.endAt ?? e.startAt) >= now);
  const ticketTotal = ticketSales.reduce((a, t) => a + t.quantity, 0);
  const event = {
    published: events.length,
    upcoming: upcomingEvents.length,
    past: events.length - upcomingEvents.length,
    paidEvents: events.filter((e) => e.isPaid).length,
    participants: participants.length,
    attended: participants.filter((p) => p.status === "ATTENDED").length,
    eventsReferred: new Set(participants.map((p) => p.eventId)).size,
    ticketsSold: ticketTotal,
    ticketRevenue: ticketSales.reduce((a, t) => a + t.quantity * t.salePrice, 0),
    ticketMargin: ticketSales.reduce((a, t) => a + t.margin, 0),
    quotaTotal: ticketQuotas.reduce((a, q) => a + q.quantity, 0),
    quotaRemaining: ticketQuotas.reduce((a, q) => a + q.remaining, 0),
    claimPending: ticketClaims.filter((c) => c.status === "PENDING").reduce((a, c) => a + c.amount, 0),
    claimApproved: ticketClaims.filter((c) => c.status === "APPROVED").reduce((a, c) => a + c.amount, 0),
  };

  // ---- tools marketing
  const kind = (k: string) => promo.find((p) => p.kind === k)?._count ?? 0;
  const bankUrl = bankSetting?.value.trim() ?? "";
  const tools = {
    videos: kind("VIDEO"),
    posters: kind("POSTER"),
    bankKonten: /^https?:\/\//i.test(bankUrl),
    promoLinks: links.length,
    promoLinkSources: [...new Set(links.map((l) => l.source))].map((s) => ({ source: s, label: links.find((l) => l.source === s)!.label, clicks: bySource.get(s) ?? 0 })).sort((a, b) => b.clicks - a.clicks),
  };

  return {
    funnel: {
      clicks: totalClicks, leads: totalLeads, paid: totalPaid, revenue, commission: commissionTotal,
      clickToLead: pct(totalLeads, totalClicks), leadToPaid: pct(totalPaid, totalLeads), clickToPaid: pct(totalPaid, totalClicks),
    },
    last30, trend, programs, eventPerf, sources, devices,
    followUp: [...byFollow.entries()].map(([status, value]) => ({ status, value })),
    ad, event, tools,
  };
}

export type AffiliateAnalytics = Awaited<ReturnType<typeof affiliateAnalytics>>;
