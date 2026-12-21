import { prisma } from "../db";
import { bdkConfigured, bdkMatching, type BdkRow } from "../bdk";

export interface JoinRow { id: number; name: string; code?: string; join: number; paid: number; pending: number; tickets?: number; clicks?: number; leads?: number }
export interface JoinData { total: number; paid: number; pending: number; programs: JoinRow[]; events: JoinRow[]; bdkRows: BdkRow[] | null }

/** Peserta yang join lewat affiliate: dari program (BDK, AJS, ...) dan event, sampai bayar lunas. */
export async function joinProgramData(affiliateId: number, affiliateCode: string | null): Promise<JoinData> {
  const [orders, myProducts, visits, leads, leadRows, participants] = await Promise.all([
    prisma.order.findMany({
      where: { affiliateId, type: { in: ["PRODUCT", "TICKET"] }, status: { notIn: ["CANCELLED", "FAILED"] } },
      select: { type: true, status: true, productId: true, quantity: true, ticketType: { select: { eventId: true } } },
    }),
    prisma.affiliateProduct.findMany({ where: { affiliateId }, include: { product: { select: { id: true, name: true, code: true } } } }),
    prisma.referralVisit.groupBy({ by: ["productId"], where: { affiliateId, isCounted: true }, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["productId"], where: { affiliateId }, _count: { _all: true } }),
    prisma.lead.findMany({ where: { affiliateId }, select: { whatsapp: true, email: true, source: true, productId: true } }),
    // Peserta event lewat link affiliate: event gratis (tanpa Order) maupun tiket berbayar (otomatis dibuat saat lunas).
    prisma.eventParticipant.groupBy({ by: ["eventId"], where: { affiliateId, status: { not: "CANCELLED" } }, _count: { _all: true } }),
  ]);
  const programs = new Map<number, JoinRow>(myProducts.map((p) => [p.product.id, { id: p.product.id, name: p.product.name, code: p.product.code, join: 0, paid: 0, pending: 0, clicks: 0, leads: 0 }]));
  const events = new Map<number, JoinRow>();
  for (const o of orders) {
    const paid = o.status === "PAID", pend = o.status === "PENDING_PAYMENT" || o.status === "PENDING_VERIFICATION";
    let row: JoinRow | undefined;
    if (o.type === "PRODUCT" && o.productId) {
      row = programs.get(o.productId) ?? { id: o.productId, name: `Program #${o.productId}`, join: 0, paid: 0, pending: 0, clicks: 0, leads: 0 };
      programs.set(o.productId, row);
    } else if (o.type === "TICKET" && o.ticketType) {
      row = events.get(o.ticketType.eventId) ?? { id: o.ticketType.eventId, name: "", join: 0, paid: 0, pending: 0, tickets: 0 };
      events.set(o.ticketType.eventId, row);
      if (paid) row.tickets = (row.tickets ?? 0) + o.quantity;
    }
    if (!row) continue;
    if (paid) { row.join++; row.paid++; }
    if (pend) row.pending++;
  }
  // Join event = jumlah peserta terdaftar (bukan hanya order tiket berbayar), agar event gratis ikut terhitung.
  for (const p of participants) {
    const row = events.get(p.eventId) ?? { id: p.eventId, name: "", join: 0, paid: 0, pending: 0, tickets: 0 };
    row.join = p._count._all;
    events.set(p.eventId, row);
  }
  for (const v of visits) { const r = v.productId ? programs.get(v.productId) : undefined; if (r) r.clicks = v._count._all; }
  for (const l of leads) { const r = programs.get(l.productId); if (r) r.leads = l._count._all; }
  // BDK: pendaftar & status bayar dibaca langsung dari sistem BDK (sama dengan halaman program).
  // Leads = semua pendaftar (belum/sudah bayar); Join = yang sudah aktif/lunas.
  let bdkRows: BdkRow[] | null = null;
  const bdkProduct = myProducts.find((p) => p.product.code === "BDK");
  if (bdkProduct && bdkConfigured()) {
    try {
      const rows = await bdkMatching(affiliateCode, leadRows.filter((l) => l.productId === bdkProduct.product.id));
      bdkRows = rows;
      const r = programs.get(bdkProduct.product.id)!;
      r.leads = rows.length;
      r.paid = rows.filter((x) => x.bayar === "AKTIF").length;
      r.join = r.paid;
      r.pending = rows.filter((x) => x.bayar === "BELUM" || x.bayar === "DITOLAK" || x.bayar === "VERIFIKASI").length;
    } catch (e) { console.error("[join-program bdk]", e); }
  }
  if (events.size) {
    const evs = await prisma.event.findMany({ where: { id: { in: [...events.keys()] } }, select: { id: true, name: true } });
    for (const e of evs) events.get(e.id)!.name = e.name;
  }
  const sum = (rows: JoinRow[], k: "join" | "paid" | "pending") => rows.reduce((a, r) => a + r[k], 0);
  // Program yang masih "Coming soon" (belum terintegrasi, mis. AJS) tidak ditampilkan dulu di Data Join Program.
  const soon = new Set((await prisma.product.findMany({ where: { comingSoon: true }, select: { id: true } })).map((p) => p.id));
  const P = [...programs.values()].filter((r) => !soon.has(r.id)).sort((a, b) => b.join - a.join || a.name.localeCompare(b.name));
  const E = [...events.values()].sort((a, b) => b.join - a.join);
  const all = [...P, ...E];
  return { total: sum(all, "join"), paid: sum(all, "paid"), pending: sum(all, "pending"), programs: P, events: E, bdkRows };
}
