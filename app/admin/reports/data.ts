// Definisi 11 laporan (3.17). Dipakai halaman laporan & endpoint ekspor XLSX.
import { prisma } from "@/lib/db";
import type { Period } from "@/lib/period";
import { safeDiv } from "@/lib/utils";
import { getBalancesByAffiliate } from "@/lib/services/wallet";
import { adMetrics, PLATFORM_LABEL, sumReports } from "../ads/metrics";
import type { ModuleKey } from "@/lib/permissions";

export type ColKind = "text" | "num" | "rp" | "date" | "datetime" | "pct" | "x" | "status";

export interface ReportCol {
  header: string;
  key: string;
  kind?: ColKind;
}

export type Row = Record<string, string | number | null | Date>;

export interface ChartSpec {
  type: "line" | "bar";
  title: string;
  kind: "num" | "rp";
  data: { label: string; value: number }[];
}

export interface ReportResult {
  summary: { label: string; value: number | string | null; kind?: ColKind }[];
  columns: ReportCol[];
  rows: Row[];
  chart?: ChartSpec;
}

export interface ReportDef {
  key: string;
  label: string;
  module: ModuleKey; // modul sumber (selain izin "report")
  run: (p: Period) => Promise<ReportResult>;
}

const range = (p: Period) => ({ gte: p.from, lt: p.to });
/** Untuk jadwal (event/presentasi): "Semua waktu" ikut menyertakan jadwal mendatang. */
const schedRange = (p: Period) => (p.key === "all" ? { gte: p.from } : range(p));
const dayKey = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);

/** Kelompokkan nilai per hari (WIB); bila rentang > 62 hari, per bulan. */
function series(p: Period, items: { at: Date; value: number }[]) {
  const spanDays = (p.to.getTime() - p.from.getTime()) / 86400_000;
  const byMonth = spanDays > 62;
  const map = new Map<string, number>();
  for (const it of items) {
    const k = byMonth ? dayKey(it.at).slice(0, 7) : dayKey(it.at);
    map.set(k, (map.get(k) ?? 0) + it.value);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label: byMonth ? label : label.slice(5), value }));
}

// --------------------------------------------------------------------------- 1. Affiliate
async function affiliateReport(p: Period): Promise<ReportResult> {
  const [affs, visits, leads, orders, comms, balances, newRegs, approvedInPeriod, pending] = await Promise.all([
    prisma.affiliate.findMany({ where: { code: { not: null } }, orderBy: { name: "asc" } }),
    prisma.referralVisit.groupBy({ by: ["affiliateId"], where: { createdAt: range(p), isCounted: true }, _count: true }),
    prisma.lead.groupBy({ by: ["affiliateId"], where: { createdAt: range(p), affiliateId: { not: null } }, _count: true }),
    prisma.order.groupBy({ by: ["affiliateId"], where: { paidAt: range(p), status: "PAID", affiliateId: { not: null } }, _count: true, _sum: { totalAmount: true } }),
    prisma.commission.groupBy({ by: ["affiliateId"], where: { createdAt: range(p), status: "CREDITED" }, _sum: { amount: true } }),
    getBalancesByAffiliate(),
    prisma.affiliate.count({ where: { createdAt: range(p) } }),
    prisma.affiliate.count({ where: { reviewedAt: range(p), status: "APPROVED" } }),
    prisma.affiliate.count({ where: { status: "PENDING" } }),
  ]);
  const m = <T extends { affiliateId: number | null }>(arr: T[]) => new Map(arr.map((a) => [a.affiliateId, a]));
  const V = m(visits), L = m(leads), O = m(orders), C = m(comms);
  const rows = affs.map((a) => {
    const clicks = V.get(a.id)?._count ?? 0;
    const lc = L.get(a.id)?._count ?? 0;
    const oc = O.get(a.id)?._count ?? 0;
    return {
      code: a.code, name: a.name, city: a.city, status: a.status, clicks, leads: lc, transactions: oc,
      revenue: O.get(a.id)?._sum.totalAmount ?? 0, commission: C.get(a.id)?._sum.amount ?? 0,
      conversion: safeDiv(oc, lc), wallet: balances.get(a.id)?.available ?? 0,
    };
  }).sort((a, b) => (b.revenue as number) - (a.revenue as number));
  return {
    summary: [
      { label: "Affiliate aktif (berkode)", value: affs.filter((a) => a.status === "APPROVED").length, kind: "num" },
      { label: "Pendaftar baru", value: newRegs, kind: "num" },
      { label: "Disetujui pada periode", value: approvedInPeriod, kind: "num" },
      { label: "Menunggu persetujuan", value: pending, kind: "num" },
    ],
    columns: [
      { header: "Kode", key: "code" }, { header: "Nama", key: "name" }, { header: "Kota", key: "city" }, { header: "Status", key: "status", kind: "status" },
      { header: "Klik", key: "clicks", kind: "num" }, { header: "Leads", key: "leads", kind: "num" }, { header: "Transaksi", key: "transactions", kind: "num" },
      { header: "Konversi", key: "conversion", kind: "pct" }, { header: "Revenue", key: "revenue", kind: "rp" }, { header: "Komisi", key: "commission", kind: "rp" },
      { header: "Saldo tersedia", key: "wallet", kind: "rp" },
    ],
    rows,
    chart: { type: "bar", title: "Top 10 affiliate berdasarkan revenue", kind: "rp", data: rows.slice(0, 10).map((r) => ({ label: String(r.code), value: r.revenue as number })) },
  };
}

// --------------------------------------------------------------------------- 2. Referral
async function referralReport(p: Period): Promise<ReportResult> {
  const visits = await prisma.referralVisit.findMany({
    where: { createdAt: range(p) },
    select: { affiliateId: true, productId: true, visitorId: true, isCounted: true, createdAt: true, utmSource: true, _count: { select: { leads: true } } },
  });
  const [affs, prods] = await Promise.all([
    prisma.affiliate.findMany({ select: { id: true, code: true, name: true } }),
    prisma.product.findMany({ select: { id: true, code: true } }),
  ]);
  const A = new Map(affs.map((a) => [a.id, a])), P = new Map(prods.map((x) => [x.id, x.code]));
  const groups = new Map<string, { a: number; p: number; total: number; counted: number; visitors: Set<string>; leads: number; sources: Map<string, number> }>();
  for (const v of visits) {
    const k = `${v.affiliateId}:${v.productId}`;
    const g = groups.get(k) ?? { a: v.affiliateId, p: v.productId, total: 0, counted: 0, visitors: new Set(), leads: 0, sources: new Map() };
    g.total++; if (v.isCounted) g.counted++; g.visitors.add(v.visitorId); g.leads += v._count.leads;
    const s = v.utmSource || "(langsung)"; g.sources.set(s, (g.sources.get(s) ?? 0) + 1);
    groups.set(k, g);
  }
  const rows = [...groups.values()].map((g) => ({
    code: A.get(g.a)?.code ?? "-", name: A.get(g.a)?.name ?? "-", product: P.get(g.p) ?? "-",
    total: g.total, counted: g.counted, invalid: g.total - g.counted, visitors: g.visitors.size, leads: g.leads,
    rate: safeDiv(g.leads, g.counted),
    topSource: [...g.sources.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "-",
  })).sort((a, b) => b.counted - a.counted);
  const counted = visits.filter((v) => v.isCounted).length;
  const leads = visits.reduce((s, v) => s + v._count.leads, 0);
  return {
    summary: [
      { label: "Total klik", value: visits.length, kind: "num" },
      { label: "Klik valid", value: counted, kind: "num" },
      { label: "Klik ganda/tidak wajar", value: visits.length - counted, kind: "num" },
      { label: "Leads dari referral", value: leads, kind: "num" },
    ],
    columns: [
      { header: "Kode", key: "code" }, { header: "Affiliate", key: "name" }, { header: "Produk", key: "product" },
      { header: "Total klik", key: "total", kind: "num" }, { header: "Klik valid", key: "counted", kind: "num" }, { header: "Tidak dihitung", key: "invalid", kind: "num" },
      { header: "Pengunjung unik", key: "visitors", kind: "num" }, { header: "Leads", key: "leads", kind: "num" }, { header: "Klik→Lead", key: "rate", kind: "pct" },
      { header: "Sumber teratas", key: "topSource" },
    ],
    rows,
    chart: { type: "line", title: "Klik valid", kind: "num", data: series(p, visits.filter((v) => v.isCounted).map((v) => ({ at: v.createdAt, value: 1 }))) },
  };
}

// --------------------------------------------------------------------------- 3. Leads
async function leadsReport(p: Period): Promise<ReportResult> {
  const leads = await prisma.lead.findMany({ where: { createdAt: range(p) }, include: { product: true, affiliate: true }, orderBy: { createdAt: "desc" } });
  const by = (k: "followUpStatus" | "paymentStatus", v: string) => leads.filter((l) => l[k] === v).length;
  return {
    summary: [
      { label: "Total leads", value: leads.length, kind: "num" },
      { label: "Via affiliate", value: leads.filter((l) => l.affiliateId).length, kind: "num" },
      { label: "Konversi (CONVERTED)", value: by("followUpStatus", "CONVERTED"), kind: "num" },
      { label: "Lunas", value: by("paymentStatus", "PAID"), kind: "num" },
    ],
    columns: [
      { header: "Tanggal", key: "date", kind: "datetime" }, { header: "Nama", key: "name" }, { header: "WhatsApp", key: "wa" }, { header: "Email", key: "email" },
      { header: "Produk", key: "product" }, { header: "Affiliate", key: "affiliate" }, { header: "Sumber", key: "source" },
      { header: "Follow-up", key: "followUp", kind: "status" }, { header: "Pembayaran", key: "payment", kind: "status" },
    ],
    rows: leads.map((l) => ({
      date: l.createdAt, name: l.name, wa: l.whatsapp, email: l.email, product: l.product.code,
      affiliate: l.affiliate ? `${l.affiliate.code} — ${l.affiliate.name}` : "-", source: l.source, followUp: l.followUpStatus, payment: l.paymentStatus,
    })),
    chart: { type: "line", title: "Pertumbuhan leads", kind: "num", data: series(p, leads.map((l) => ({ at: l.createdAt, value: 1 }))) },
  };
}

// --------------------------------------------------------------------------- 4. Conversion
async function conversionReport(p: Period): Promise<ReportResult> {
  const leads = await prisma.lead.findMany({
    where: { createdAt: range(p) },
    select: { productId: true, affiliateId: true, paymentStatus: true, product: { select: { code: true } }, affiliate: { select: { code: true, name: true } } },
  });
  const groups = new Map<string, { label: string; product: string; leads: number; paid: number }>();
  const add = (k: string, label: string, product: string, paid: boolean) => {
    const g = groups.get(k) ?? { label, product, leads: 0, paid: 0 };
    g.leads++; if (paid) g.paid++; groups.set(k, g);
  };
  for (const l of leads) {
    const paid = l.paymentStatus === "PAID";
    add(`p:${l.productId}`, `Semua — ${l.product.code}`, l.product.code, paid);
    add(`a:${l.affiliateId ?? 0}:${l.productId}`, l.affiliate ? `${l.affiliate.code} — ${l.affiliate.name}` : "Tanpa affiliate (pusat)", l.product.code, paid);
  }
  const rows = [...groups.entries()].sort(([a], [b]) => (a.startsWith("p:") === b.startsWith("p:") ? 0 : a.startsWith("p:") ? -1 : 1))
    .map(([, g]) => ({ segment: g.label, product: g.product, leads: g.leads, paid: g.paid, rate: safeDiv(g.paid, g.leads) }));
  const paid = leads.filter((l) => l.paymentStatus === "PAID").length;
  return {
    summary: [
      { label: "Leads", value: leads.length, kind: "num" },
      { label: "Leads lunas / join", value: paid, kind: "num" },
      { label: "Conversion rate", value: safeDiv(paid, leads.length), kind: "pct" },
    ],
    columns: [
      { header: "Segmen", key: "segment" }, { header: "Produk", key: "product" }, { header: "Leads", key: "leads", kind: "num" },
      { header: "Lunas/Join", key: "paid", kind: "num" }, { header: "Conversion", key: "rate", kind: "pct" },
    ],
    rows,
  };
}

// --------------------------------------------------------------------------- 5. Sales
async function salesReport(p: Period): Promise<ReportResult> {
  const orders = await prisma.order.findMany({
    where: { OR: [{ createdAt: range(p) }, { paidAt: range(p) }] },
    include: { product: true, affiliate: true, ticketType: { include: { event: true } } },
    orderBy: { createdAt: "desc" },
  });
  const paidInPeriod = orders.filter((o) => o.status === "PAID" && o.paidAt && o.paidAt >= p.from && o.paidAt < p.to);
  return {
    summary: [
      { label: "Order dibuat", value: orders.filter((o) => o.createdAt >= p.from && o.createdAt < p.to).length, kind: "num" },
      { label: "Transaksi lunas", value: paidInPeriod.length, kind: "num" },
      { label: "Revenue", value: paidInPeriod.reduce((s, o) => s + o.totalAmount, 0), kind: "rp" },
      { label: "Refund", value: orders.filter((o) => o.status === "REFUNDED").length, kind: "num" },
    ],
    columns: [
      { header: "No. Order", key: "orderNo" }, { header: "Tanggal", key: "date", kind: "datetime" }, { header: "Jenis", key: "type" },
      { header: "Pelanggan", key: "customer" }, { header: "Item", key: "item" }, { header: "Affiliate", key: "affiliate" },
      { header: "Total", key: "total", kind: "rp" }, { header: "Status", key: "status", kind: "status" }, { header: "Dibayar", key: "paidAt", kind: "datetime" },
    ],
    rows: orders.map((o) => ({
      orderNo: o.orderNo, date: o.createdAt, type: o.type, customer: o.customerName,
      item: o.product?.code ?? (o.ticketType ? `${o.ticketType.event.name} — ${o.ticketType.name} x${o.quantity}` : "-"),
      affiliate: o.affiliate?.code ?? "-", total: o.totalAmount, status: o.status, paidAt: o.paidAt,
    })),
    chart: { type: "bar", title: "Revenue lunas", kind: "rp", data: series(p, paidInPeriod.map((o) => ({ at: o.paidAt!, value: o.totalAmount }))) },
  };
}

// --------------------------------------------------------------------------- 6. Commission
async function commissionReport(p: Period): Promise<ReportResult> {
  const list = await prisma.commission.findMany({ where: { createdAt: range(p) }, include: { affiliate: true, product: true, order: true }, orderBy: { createdAt: "desc" } });
  const credited = list.filter((c) => c.status === "CREDITED");
  return {
    summary: [
      { label: "Komisi aktif", value: credited.reduce((s, c) => s + c.amount, 0), kind: "rp" },
      { label: "Jumlah komisi", value: credited.length, kind: "num" },
      { label: "Dibalik (reversal)", value: list.filter((c) => c.status === "REVERSED").reduce((s, c) => s + c.amount, 0), kind: "rp" },
    ],
    columns: [
      { header: "Tanggal", key: "date", kind: "datetime" }, { header: "Affiliate", key: "affiliate" }, { header: "Produk", key: "product" },
      { header: "Order", key: "orderNo" }, { header: "Dasar", key: "baseType" }, { header: "Nilai dasar", key: "base", kind: "rp" },
      { header: "Persen", key: "percent", kind: "num" }, { header: "Komisi", key: "amount", kind: "rp" }, { header: "Status", key: "status", kind: "status" },
    ],
    rows: list.map((c) => ({
      date: c.createdAt, affiliate: `${c.affiliate.code} — ${c.affiliate.name}`, product: c.product.code, orderNo: c.order.orderNo,
      baseType: c.baseType, base: c.baseAmount, percent: Number(c.percent), amount: c.amount, status: c.status,
    })),
    chart: { type: "bar", title: "Komisi dikreditkan", kind: "rp", data: series(p, credited.map((c) => ({ at: c.createdAt, value: c.amount }))) },
  };
}

// --------------------------------------------------------------------------- 7. Wallet
async function walletReport(p: Period): Promise<ReportResult> {
  const [affs, balances, mutations] = await Promise.all([
    prisma.affiliate.findMany({ where: { wallet: { isNot: null } }, select: { id: true, code: true, name: true } }),
    getBalancesByAffiliate(),
    prisma.walletLedger.groupBy({ by: ["type", "direction"], where: { createdAt: range(p) }, _sum: { amount: true } }),
  ]);
  const mut = (t: string, d?: string) => mutations.filter((m) => m.type === t && (!d || m.direction === d)).reduce((s, m) => s + (m._sum.amount ?? 0), 0);
  return {
    summary: [
      { label: "Kredit komisi (periode)", value: mut("COMMISSION_CREDIT"), kind: "rp" },
      { label: "Dialokasikan (periode)", value: mut("AD_BUDGET_ALLOCATION"), kind: "rp" },
      { label: "Terpakai iklan (periode)", value: mut("AD_SPEND"), kind: "rp" },
      { label: "Pembalikan (periode)", value: mut("COMMISSION_REVERSAL"), kind: "rp" },
    ],
    columns: [
      { header: "Kode", key: "code" }, { header: "Affiliate", key: "name" }, { header: "Total kredit", key: "credited", kind: "rp" },
      { header: "Tersedia", key: "available", kind: "rp" }, { header: "Dialokasikan", key: "allocated", kind: "rp" },
      { header: "Terpakai", key: "spent", kind: "rp" }, { header: "Dibalik", key: "reversed", kind: "rp" },
    ],
    rows: affs.map((a) => {
      const b = balances.get(a.id);
      return { code: a.code, name: a.name, credited: b?.credited ?? 0, available: b?.available ?? 0, allocated: b?.allocated ?? 0, spent: b?.spent ?? 0, reversed: b?.reversed ?? 0 };
    }).sort((a, b) => b.available - a.available),
  };
}

// --------------------------------------------------------------------------- 8. Event
async function eventReport(p: Period): Promise<ReportResult> {
  const events = await prisma.event.findMany({
    where: { startAt: schedRange(p) },
    include: { participants: { select: { status: true } }, ticketTypes: { select: { allocated: true, soldCentral: true, sales: { select: { quantity: true, salePrice: true, channel: true } } } } },
    orderBy: { startAt: "asc" },
  });
  const rows = events.map((e) => {
    const sales = e.ticketTypes.flatMap((t) => t.sales);
    return {
      name: e.name, category: e.category, date: e.startAt, status: e.status, capacity: e.capacity,
      participants: e.participants.filter((x) => x.status !== "CANCELLED").length,
      attended: e.participants.filter((x) => x.status === "ATTENDED").length,
      tickets: sales.reduce((s, x) => s + x.quantity, 0),
      revenue: sales.reduce((s, x) => s + x.quantity * x.salePrice, 0),
    };
  });
  return {
    summary: [
      { label: "Event", value: events.length, kind: "num" },
      { label: "Peserta", value: rows.reduce((s, r) => s + r.participants, 0), kind: "num" },
      { label: "Hadir", value: rows.reduce((s, r) => s + r.attended, 0), kind: "num" },
      { label: "Tiket terjual", value: rows.reduce((s, r) => s + r.tickets, 0), kind: "num" },
    ],
    columns: [
      { header: "Event", key: "name" }, { header: "Kategori", key: "category" }, { header: "Tanggal", key: "date", kind: "datetime" },
      { header: "Status", key: "status", kind: "status" }, { header: "Kapasitas", key: "capacity", kind: "num" }, { header: "Peserta", key: "participants", kind: "num" },
      { header: "Hadir", key: "attended", kind: "num" }, { header: "Tiket", key: "tickets", kind: "num" }, { header: "Nilai tiket", key: "revenue", kind: "rp" },
    ],
    rows,
  };
}

// --------------------------------------------------------------------------- 9. Ticket sales
async function ticketReport(p: Period): Promise<ReportResult> {
  const sales = await prisma.ticketSale.findMany({
    where: { createdAt: range(p) }, include: { ticketType: { include: { event: true } }, affiliate: true }, orderBy: { createdAt: "desc" },
  });
  const qty = (ch?: string) => sales.filter((s) => !ch || s.channel === ch).reduce((a, s) => a + s.quantity, 0);
  return {
    summary: [
      { label: "Tiket terjual", value: qty(), kind: "num" },
      { label: "Via affiliate / pusat", value: `${qty("AFFILIATE")} / ${qty("CENTRAL")}` },
      { label: "Nilai penjualan", value: sales.reduce((a, s) => a + s.quantity * s.salePrice, 0), kind: "rp" },
      { label: "Margin affiliate", value: sales.reduce((a, s) => a + s.margin, 0), kind: "rp" },
    ],
    columns: [
      { header: "Kode tiket", key: "code" }, { header: "Tanggal", key: "date", kind: "datetime" }, { header: "Event", key: "event" }, { header: "Jenis", key: "type" },
      { header: "Channel", key: "channel" }, { header: "Affiliate", key: "affiliate" }, { header: "Pembeli", key: "buyer" },
      { header: "Qty", key: "qty", kind: "num" }, { header: "Harga jual", key: "price", kind: "rp" }, { header: "Harga modal", key: "cost", kind: "rp" }, { header: "Margin", key: "margin", kind: "rp" },
    ],
    rows: sales.map((s) => ({
      code: s.ticketCode, date: s.createdAt, event: s.ticketType.event.name, type: s.ticketType.name, channel: s.channel,
      affiliate: s.affiliate?.code ?? "-", buyer: s.buyerName, qty: s.quantity, price: s.salePrice, cost: s.costPrice, margin: s.margin,
    })),
    chart: { type: "bar", title: "Tiket terjual", kind: "num", data: series(p, sales.map((s) => ({ at: s.createdAt, value: s.quantity }))) },
  };
}

// --------------------------------------------------------------------------- 10. Advertising
async function adsReport(p: Period): Promise<ReportResult> {
  const reports = await prisma.adReport.findMany({ where: { reportDate: range(p) }, include: { campaign: { include: { affiliate: true, product: true } } } });
  const groups = new Map<number, { c: (typeof reports)[number]["campaign"]; list: typeof reports }>();
  for (const r of reports) {
    const g = groups.get(r.campaignId) ?? { c: r.campaign, list: [] };
    g.list.push(r); groups.set(r.campaignId, g);
  }
  const rows = [...groups.values()].map(({ c, list }) => {
    const t = sumReports(list); const m = adMetrics(t);
    return {
      campaign: c.name, affiliate: c.affiliate.code, product: c.product.code, platform: PLATFORM_LABEL[c.platform], status: c.status,
      impressions: t.impressions, reach: t.reach, clicks: t.clicks, spend: t.spend, leads: t.leads, conversions: t.conversions, revenue: t.revenue,
      cpl: m.cpl, cpc: m.cpc, cpm: m.cpm, roas: m.roas,
    };
  });
  const t = sumReports(reports); const m = adMetrics(t);
  return {
    summary: [
      { label: "Spend", value: t.spend, kind: "rp" },
      { label: "Leads iklan", value: t.leads, kind: "num" },
      { label: "CPL", value: m.cpl, kind: "rp" },
      { label: "ROAS", value: m.roas, kind: "x" },
    ],
    columns: [
      { header: "Campaign", key: "campaign" }, { header: "Affiliate", key: "affiliate" }, { header: "Produk", key: "product" }, { header: "Platform", key: "platform" },
      { header: "Status", key: "status", kind: "status" }, { header: "Impression", key: "impressions", kind: "num" }, { header: "Reach", key: "reach", kind: "num" },
      { header: "Klik", key: "clicks", kind: "num" }, { header: "Spend", key: "spend", kind: "rp" }, { header: "Leads", key: "leads", kind: "num" },
      { header: "Konversi", key: "conversions", kind: "num" }, { header: "Revenue", key: "revenue", kind: "rp" }, { header: "CPL", key: "cpl", kind: "rp" },
      { header: "CPC", key: "cpc", kind: "rp" }, { header: "CPM", key: "cpm", kind: "rp" }, { header: "ROAS", key: "roas", kind: "x" },
    ],
    rows,
    chart: { type: "bar", title: "Spend iklan", kind: "rp", data: series(p, reports.map((r) => ({ at: r.reportDate, value: r.spend }))) },
  };
}

// --------------------------------------------------------------------------- 11. Business Presentation
async function bpReport(p: Period): Promise<ReportResult> {
  const list = await prisma.bpSchedule.findMany({ where: { startAt: schedRange(p) }, include: { bookings: true }, orderBy: { startAt: "asc" } });
  const rows = list.map((s) => {
    const c = (st: string) => s.bookings.filter((b) => b.status === st).length;
    return {
      title: s.title, date: s.startAt, officer: s.officer, mode: s.isOnline ? "Online" : "Offline", status: s.status, capacity: s.capacity,
      bookings: s.bookings.filter((b) => b.status !== "CANCELLED").length, confirmed: c("CONFIRMED"), attended: c("ATTENDED"), noShow: c("NO_SHOW"),
      joined: s.bookings.filter((b) => b.result === "JOINED").length,
    };
  });
  const sum = (k: keyof (typeof rows)[number]) => rows.reduce((a, r) => a + (r[k] as number), 0);
  return {
    summary: [
      { label: "Jadwal", value: list.length, kind: "num" },
      { label: "Booking", value: sum("bookings"), kind: "num" },
      { label: "Hadir", value: sum("attended"), kind: "num" },
      { label: "Join setelah presentasi", value: sum("joined"), kind: "num" },
    ],
    columns: [
      { header: "Judul", key: "title" }, { header: "Tanggal", key: "date", kind: "datetime" }, { header: "Petugas", key: "officer" }, { header: "Mode", key: "mode" },
      { header: "Status", key: "status", kind: "status" }, { header: "Kuota", key: "capacity", kind: "num" }, { header: "Booking", key: "bookings", kind: "num" },
      { header: "Konfirmasi", key: "confirmed", kind: "num" }, { header: "Hadir", key: "attended", kind: "num" }, { header: "No-show", key: "noShow", kind: "num" },
      { header: "Join", key: "joined", kind: "num" },
    ],
    rows,
  };
}

export const REPORTS: ReportDef[] = [
  { key: "affiliate", label: "Affiliate", module: "affiliate", run: affiliateReport },
  { key: "referral", label: "Referral", module: "tracking", run: referralReport },
  { key: "leads", label: "Leads", module: "lead", run: leadsReport },
  { key: "conversion", label: "Konversi", module: "lead", run: conversionReport },
  { key: "sales", label: "Penjualan", module: "sales", run: salesReport },
  { key: "commission", label: "Komisi", module: "commission", run: commissionReport },
  { key: "wallet", label: "Saldo Iklan", module: "wallet", run: walletReport },
  { key: "event", label: "Event", module: "event", run: eventReport },
  { key: "ticket", label: "Penjualan Tiket", module: "ticket", run: ticketReport },
  { key: "advertising", label: "Iklan", module: "ads", run: adsReport },
  { key: "bp", label: "Business Presentation", module: "bp", run: bpReport },
];

export const findReport = (key: string) => REPORTS.find((r) => r.key === key);
