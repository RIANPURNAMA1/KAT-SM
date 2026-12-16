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

export type StatPart = { clicks: number; leads: number; paid: number; commission: number };
export type AffiliateStat = StatPart & { program: StatPart; event: StatPart };
const kosong = (): StatPart => ({ clicks: 0, leads: 0, paid: 0, commission: 0 });

/**
 * Statistik ringkas per affiliate, dipisah Program dan Event (total = program + event).
 * Program: klik link program, leads, order produk lunas, komisi.
 * Event:   klik link event, pendaftar event (peserta gratis/berbayar + order tiket yang belum lunas),
 *          order tiket lunas, margin penjualan tiket.
 */
export async function affiliateStats(affiliateIds: number[]) {
  const m = new Map<number, AffiliateStat>();
  if (affiliateIds.length === 0) return m;
  const ids = { in: affiliateIds };
  const [clicks, leads, paid, comm, evClicks, evPeserta, evPending, evPaid, evMargin] = await Promise.all([
    prisma.referralVisit.groupBy({ by: ["affiliateId"], where: { affiliateId: ids, isCounted: true }, _count: true }),
    prisma.lead.groupBy({ by: ["affiliateId"], where: { affiliateId: ids }, _count: true }),
    prisma.order.groupBy({ by: ["affiliateId"], where: { affiliateId: ids, status: "PAID", type: { not: "TICKET" } }, _count: true }),
    prisma.commission.groupBy({ by: ["affiliateId"], where: { affiliateId: ids, status: "CREDITED" }, _sum: { amount: true } }),
    // Event: tabel klik event bisa belum ada di Prisma client lama (server belum restart) → anggap 0.
    (async () => { try { return await prisma.eventVisit.groupBy({ by: ["affiliateId"], where: { affiliateId: ids, isCounted: true }, _count: true }); } catch { return []; } })(),
    prisma.eventParticipant.groupBy({ by: ["affiliateId"], where: { affiliateId: ids, status: { not: "CANCELLED" } }, _count: true }),
    prisma.order.groupBy({ by: ["affiliateId"], where: { affiliateId: ids, type: "TICKET", status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] } }, _count: true }),
    prisma.order.groupBy({ by: ["affiliateId"], where: { affiliateId: ids, type: "TICKET", status: "PAID" }, _count: true }),
    prisma.ticketSale.groupBy({ by: ["affiliateId"], where: { affiliateId: ids }, _sum: { margin: true } }),
  ]);
  for (const id of affiliateIds) m.set(id, { ...kosong(), program: kosong(), event: kosong() });
  const add = (id: number | null, part: "program" | "event", k: keyof StatPart, v: number) => {
    const r = id != null ? m.get(id) : undefined;
    if (!r) return;
    r[part][k] += v;
    r[k] += v;
  };
  for (const r of clicks) add(r.affiliateId, "program", "clicks", r._count);
  for (const r of leads) add(r.affiliateId, "program", "leads", r._count);
  for (const r of paid) add(r.affiliateId, "program", "paid", r._count);
  for (const r of comm) add(r.affiliateId, "program", "commission", r._sum.amount ?? 0);
  for (const r of evClicks) add(r.affiliateId, "event", "clicks", r._count);
  for (const r of evPeserta) add(r.affiliateId, "event", "leads", r._count);
  for (const r of evPending) add(r.affiliateId, "event", "leads", r._count);
  for (const r of evPaid) add(r.affiliateId, "event", "paid", r._count);
  for (const r of evMargin) add(r.affiliateId, "event", "commission", r._sum.margin ?? 0);
  return m;
}

/**
 * Event yang dipromosikan tiap affiliate: punya link event, klik link event, peserta,
 * order tiket, atau kuota tiket di event itu. Dipakai kolom "Produk" di daftar member.
 */
export async function affiliateEvents(affiliateIds: number[]) {
  const m = new Map<number, { id: number; name: string }[]>();
  if (affiliateIds.length === 0) return m;
  const ids = { in: affiliateIds };
  const [links, visits, peserta, orders, kuota] = await Promise.all([
    prisma.eventLink.findMany({ where: { affiliateId: ids }, select: { affiliateId: true, eventId: true }, distinct: ["affiliateId", "eventId"] }),
    (async () => { try { return await prisma.eventVisit.findMany({ where: { affiliateId: ids }, select: { affiliateId: true, eventId: true }, distinct: ["affiliateId", "eventId"] }); } catch { return []; } })(),
    prisma.eventParticipant.findMany({ where: { affiliateId: ids }, select: { affiliateId: true, eventId: true }, distinct: ["affiliateId", "eventId"] }),
    prisma.order.findMany({ where: { affiliateId: ids, type: "TICKET", ticketTypeId: { not: null } }, select: { affiliateId: true, ticketType: { select: { eventId: true } } }, distinct: ["affiliateId", "ticketTypeId"] }),
    prisma.ticketQuota.findMany({ where: { affiliateId: ids }, select: { affiliateId: true, ticketType: { select: { eventId: true } } }, distinct: ["affiliateId", "ticketTypeId"] }),
  ]);
  const pasang = new Map<number, Set<number>>();
  const tambah = (aff: number | null, ev: number | null | undefined) => {
    if (aff == null || ev == null) return;
    let s = pasang.get(aff);
    if (!s) { s = new Set(); pasang.set(aff, s); }
    s.add(ev);
  };
  for (const r of links) tambah(r.affiliateId, r.eventId);
  for (const r of visits) tambah(r.affiliateId, r.eventId);
  for (const r of peserta) tambah(r.affiliateId, r.eventId);
  for (const r of orders) tambah(r.affiliateId, r.ticketType?.eventId);
  for (const r of kuota) tambah(r.affiliateId, r.ticketType.eventId);
  const evIds = [...new Set([...pasang.values()].flatMap((s) => [...s]))];
  const names = new Map((await prisma.event.findMany({ where: { id: { in: evIds } }, select: { id: true, name: true } })).map((e) => [e.id, e.name]));
  for (const [aff, s] of pasang) m.set(aff, [...s].filter((id) => names.has(id)).map((id) => ({ id, name: names.get(id)! })));
  return m;
}

export type PesertaLengkap = {
  id: number; eventId: number; name: string; gender: string | null; whatsapp: string; email: string | null;
  province: string | null; regency: string | null; district: string | null; address: string | null; motivation: string | null;
  extra: { label: string; value: string }[]; ticketCode: string | null; status: string; createdAt: string;
};

/** Rincian event per affiliate untuk halaman detail member admin: per event + peserta terbaru. */
export async function affiliateEventDetail(affiliateId: number) {
  const list = (await affiliateEvents([affiliateId])).get(affiliateId) ?? [];
  const evIds = list.map((e) => e.id);
  if (evIds.length === 0) return { events: [], peserta: [], lengkap: {} as Record<number, PesertaLengkap[]> };
  const [events, visits, peserta, orders, sales, recent, semua] = await Promise.all([
    prisma.event.findMany({ where: { id: { in: evIds } }, select: { id: true, name: true, startAt: true, isPaid: true } }),
    (async () => { try { return await prisma.eventVisit.groupBy({ by: ["eventId"], where: { affiliateId, isCounted: true }, _count: true }); } catch { return []; } })(),
    prisma.eventParticipant.groupBy({ by: ["eventId", "status"], where: { affiliateId }, _count: true }),
    prisma.order.findMany({ where: { affiliateId, type: "TICKET", status: "PAID" }, select: { ticketType: { select: { eventId: true } } } }),
    prisma.ticketSale.findMany({ where: { affiliateId }, select: { margin: true, ticketType: { select: { eventId: true } } } }),
    prisma.eventParticipant.findMany({
      where: { affiliateId }, orderBy: { createdAt: "desc" }, take: 15,
      select: { id: true, name: true, whatsapp: true, ticketCode: true, status: true, createdAt: true, eventId: true, event: { select: { name: true } } },
    }),
    // Data lengkap semua peserta member ini (untuk popup "Lihat peserta" per event)
    prisma.eventParticipant.findMany({
      where: { affiliateId, eventId: { in: evIds } }, orderBy: { createdAt: "desc" }, take: 2000,
      select: { id: true, eventId: true, name: true, gender: true, whatsapp: true, email: true, province: true, regency: true, district: true, address: true, motivation: true, extra: true, ticketCode: true, status: true, createdAt: true },
    }),
  ]);
  const rows = events
    .map((e) => {
      const p = peserta.filter((x) => x.eventId === e.id);
      const sum = (st?: string) => p.filter((x) => (st ? x.status === st : x.status !== "CANCELLED")).reduce((a, x) => a + x._count, 0);
      return {
        id: e.id, name: e.name, startAt: e.startAt, isPaid: e.isPaid,
        clicks: visits.find((v) => v.eventId === e.id)?._count ?? 0,
        peserta: sum(), hadir: sum("ATTENDED"),
        lunas: orders.filter((o) => o.ticketType?.eventId === e.id).length,
        margin: sales.filter((s) => s.ticketType.eventId === e.id).reduce((a, s) => a + s.margin, 0),
      };
    })
    .sort((a, b) => +b.startAt - +a.startAt);
  const lengkap: Record<number, PesertaLengkap[]> = {};
  for (const p of semua) {
    const extra = (Array.isArray(p.extra) ? (p.extra as { label?: unknown; value?: unknown }[]) : [])
      .filter((x) => typeof x?.label === "string" && x.label)
      .map((x) => ({ label: String(x.label), value: x.value == null ? "" : String(x.value) }));
    (lengkap[p.eventId] ??= []).push({ ...p, extra, createdAt: p.createdAt.toISOString() });
  }
  return { events: rows, peserta: recent, lengkap };
}
