import { prisma } from "../db";
import type { Payout } from "../payout";
import { normalizeWa } from "../utils";
import { newOrderNo } from "./order";
import { audit } from "../audit";
import type { Tx } from "../db";
import { notify } from "../notify";
import { normalizeAffiliateCode } from "../affiliate-code";

type Actor = { id: number; name: string } | null;

export const QUOTA_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu Bayar",
  ACTIVE: "Aktif",
  EXHAUSTED: "Habis",
  EXPIRED: "Kedaluwarsa",
  CANCELLED: "Dibatalkan",
};
export const CLAIM_STATUS_LABEL: Record<string, string> = { PENDING: "Menunggu", APPROVED: "Disetujui", REJECTED: "Ditolak" };

export const centralAvailable = (t: { stock: number; allocated: number; soldCentral: number }) =>
  Math.max(0, t.stock - t.allocated - t.soldCentral);

/** TICKET-004: affiliate mengajukan pembelian kuota (dicatat admin) → order TICKET_QUOTA + kuota PENDING_PAYMENT. */
export async function createQuotaPurchase(affiliateId: number, ticketTypeId: number, quantity: number, actor: Actor, opts: { fromPool?: boolean } = {}) {
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Jumlah tiket harus > 0.");
  return prisma.$transaction(async (tx) => {
    const aff = await tx.affiliate.findUniqueOrThrow({ where: { id: affiliateId } });
    if (aff.status !== "APPROVED") throw new Error("Hanya member berstatus APPROVED yang dapat membeli kuota.");
    const tt = await tx.ticketType.findUniqueOrThrow({ where: { id: ticketTypeId }, include: { event: true } });
    if (!tt.isActive) throw new Error("Jenis tiket tidak aktif.");
    if (tt.event.status !== "PUBLISHED" && tt.event.status !== "DRAFT") throw new Error("Event tidak lagi menerima penjualan.");
    if (opts.fromPool) {
      if ((tt.event.endAt ?? tt.event.startAt) < new Date()) throw new Error("Event sudah berakhir.");
      const openAt = poolOpenAt(tt.event);
      if (openAt > new Date()) throw new Error(`Pembelian sisa tiket baru dibuka ${poolOpenLabel(tt.event)}.`);
      const [pool, backlog] = await Promise.all([poolAvailable(tt.id, affiliateId, tx), waitlistBacklog(affiliateId, tt.id, tx)]);
      if (backlog <= 0) throw new Error("Anda belum punya pembeli di waiting list untuk jenis tiket ini.");
      if (quantity > backlog) throw new Error(`Jumlah melebihi waiting list Anda (${backlog} tiket).`);
      if (quantity > pool) throw new Error(`Sisa tiket member lain tinggal ${pool}.`);
    } else if (centralAvailable(tt) < quantity) throw new Error(`Stok pusat tidak cukup (tersedia ${centralAvailable(tt)}).`);
    if (tt.event.directSale) throw new Error("Event ini tidak memakai tiket member.");
    const total = tt.affiliatePrice * quantity;
    const order = await tx.order.create({
      data: {
        orderNo: newOrderNo("TICKET_QUOTA"),
        type: "TICKET_QUOTA",
        affiliateId: aff.id,
        ticketTypeId: tt.id,
        quantity,
        unitPrice: tt.affiliatePrice,
        grossAmount: total,
        totalAmount: total,
        customerName: aff.name,
        customerWhatsapp: aff.whatsapp,
        customerEmail: aff.email,
      },
    });
    const quota = await tx.ticketQuota.create({
      data: {
        affiliateId: aff.id,
        ticketTypeId: tt.id,
        orderId: order.id,
        quantity,
        remaining: quantity,
        unitCost: tt.affiliatePrice,
        unitSellPrice: tt.normalPrice,
        fromPool: !!opts.fromPool,
      },
    });
    await audit(actor, "TICKET_QUOTA_REQUESTED", "ticket", quota.id, null, { affiliate: aff.name, ticketType: tt.name, quantity, total, orderNo: order.orderNo }, tx);
    return { order, quota };
  });
}

export interface PublicTicketInput {
  ticketTypeId: number;
  quantity: number;
  name: string;
  whatsapp: string;
  email?: string | null;
  ref?: string | null;
  gender?: string | null;
  address?: string | null;
  province?: string | null;
  regency?: string | null;
  motivation?: string | null;
  extra?: { label: string; value: string }[];
}

/**
 * Pembelian tiket publik. Jika `ref` adalah affiliate dengan kuota AKTIF yang cukup → dijual via kuota
 * affiliate; jika tidak → dialihkan ke pusat (TICKET-012). Kuota/stok dikurangi atomik saat PAID.
 */
export async function createTicketOrder(input: PublicTicketInput) {
  const qty = Math.floor(input.quantity);
  if (!(qty >= 1 && qty <= 20)) throw new Error("Jumlah tiket 1–20.");
  const name = input.name.trim();
  if (name.length < 2) throw new Error("Nama wajib diisi.");
  const wa = normalizeWa(input.whatsapp);
  if (wa.length < 10 || wa.length > 15) throw new Error("Nomor WhatsApp tidak valid.");

  const tt = await prisma.ticketType.findUnique({ where: { id: input.ticketTypeId }, include: { event: true } });
  if (!tt || !tt.isActive || tt.event.status !== "PUBLISHED") throw new Error("Tiket tidak tersedia.");
  if ((tt.event.endAt ?? tt.event.startAt) < new Date()) throw new Error("Event sudah berakhir.");

  let quota: { id: number; affiliateId: number; unitSellPrice: number } | null = null;
  let redirectedToCentral = false;
  let waitlistAffiliateId: number | null = null;
  // Tanpa tiket member: link hanya mencatat siapa pembawa pesertanya (tanpa kuota, waiting list, atau komisi).
  let referrerId: number | null = null;
  if (input.ref) {
    const aff = await prisma.affiliate.findUnique({ where: { code: normalizeAffiliateCode(input.ref) } });
    if (aff && aff.status === "APPROVED" && tt.event.directSale) referrerId = aff.id;
    else if (aff && aff.status === "APPROVED") {
      quota = await prisma.ticketQuota.findFirst({
        where: { affiliateId: aff.id, ticketTypeId: tt.id, status: "ACTIVE", remaining: { gte: qty } },
        orderBy: { createdAt: "asc" },
        select: { id: true, affiliateId: true, unitSellPrice: true },
      });
      if (!quota) { redirectedToCentral = true; waitlistAffiliateId = aff.id; }
    }
  }
  if (!quota) {
    if (waitlistAffiliateId) {
      // Lewat link member yang kuotanya habis: masuk waiting list member itu selama masih ada slot
      // (stok pusat + sisa tiket member lain − antrian waiting list).
      const slot = await waitlistSlot(tt.id, waitlistAffiliateId);
      if (slot < qty) throw new Error(slot > 0 ? `Slot kuota tinggal ${slot} tiket pada event ini.` : "Slot kuota sudah penuh pada event ini.");
    } else if (centralAvailable(tt) < qty) throw new Error("Maaf, tiket sudah habis.");
  }

  const unitPrice = quota ? quota.unitSellPrice : tt.normalPrice;
  const total = unitPrice * qty;
  const order = await prisma.order.create({
    data: {
      orderNo: newOrderNo("TICKET"),
      type: "TICKET",
      affiliateId: quota?.affiliateId ?? referrerId,
      ticketTypeId: tt.id,
      ticketQuotaId: quota?.id ?? null,
      waitlistAffiliateId,
      quantity: qty,
      unitPrice,
      grossAmount: total,
      totalAmount: total,
      customerName: name,
      customerWhatsapp: wa,
      customerEmail: input.email?.trim() || null,
      customerGender: input.gender === "L" || input.gender === "P" ? input.gender : null,
      customerAddress: input.address?.trim().slice(0, 300) || null,
      customerProvince: input.province?.trim().slice(0, 100) || null,
      customerRegency: input.regency?.trim().slice(0, 100) || null,
      customerMotivation: input.motivation?.trim().slice(0, 1000) || null,
      customerExtra: input.extra?.length ? input.extra : undefined,
    },
  });
  // Kabari member pemilik link: ada pesanan tiket baru (menunggu pembayaran).
  if (order.affiliateId ?? order.waitlistAffiliateId) {
    void import("../member-wa").then((m) => m.kabariTiketOrder(order.id)).catch(() => {});
  }
  return { order, redirectedToCentral };
}

/** TICKET-011: kuota aktif yang event-nya sudah berakhir → EXPIRED sesuai kebijakan pusat. */
export async function expireQuotas(actor: Actor) {
  const policy = (await prisma.setting.findUnique({ where: { key: "ticket_expiry_policy" } }))?.value ?? "FORFEIT";
  const now = new Date();
  const quotas = await prisma.ticketQuota.findMany({
    where: { status: "ACTIVE" },
    include: { ticketType: { include: { event: true } }, affiliate: true },
  });
  let count = 0;
  for (const q of quotas) {
    const end = q.ticketType.event.endAt ?? q.ticketType.event.startAt;
    if (end > now) continue;
    await prisma.$transaction(async (tx) => {
      const n = await tx.ticketQuota.updateMany({ where: { id: q.id, status: "ACTIVE" }, data: { status: "EXPIRED", expiredAt: now } });
      if (n.count === 0) return;
      if (policy === "RETURN_TO_CENTRAL" && q.remaining > 0) {
        await tx.ticketType.update({ where: { id: q.ticketTypeId }, data: { allocated: { decrement: q.remaining } } });
      }
      await audit(actor, "TICKET_QUOTA_EXPIRED", "ticket", q.id, { status: "ACTIVE", remaining: q.remaining }, { status: "EXPIRED", policy }, tx);
    });
    count++;
  }
  return { count, policy };
}

/** TICKET-009: buat klaim hasil penjualan dari tiket terjual (lunas) yang belum diklaim pada sebuah kuota. */
export async function createClaim(quotaId: number, note: string | null, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    // Kunci kuota dulu: permintaan klaim yang datang bersamaan antre, jadi penjualan yang sama tidak diklaim dua kali.
    await tx.$queryRaw`SELECT id FROM ticket_quotas WHERE id = ${quotaId} FOR UPDATE`;
    const quota = await tx.ticketQuota.findUniqueOrThrow({ where: { id: quotaId }, include: { affiliate: true } });
    const pending = await tx.ticketClaim.findFirst({ where: { ticketQuotaId: quotaId, status: "PENDING" } });
    if (pending) throw new Error("Masih ada klaim yang menunggu persetujuan untuk kuota ini.");
    const sales = await tx.ticketSale.findMany({
      where: { ticketQuotaId: quotaId, claimed: false, channel: "AFFILIATE", order: { status: "PAID" } },
    });
    if (sales.length === 0) throw new Error("Tidak ada penjualan yang belum diklaim.");
    const amount = sales.reduce((a, s) => a + s.salePrice * s.quantity, 0);
    const tickets = sales.reduce((a, s) => a + s.quantity, 0);
    // Tujuan transfer: rekening tersimpan milik member (diisi member saat klaim).
    const a = quota.affiliate;
    const claim = await tx.ticketClaim.create({
      data: {
        affiliateId: quota.affiliateId, ticketQuotaId: quotaId, amount, salesCount: tickets, note,
        payoutType: a.payoutType, payoutProvider: a.payoutProvider, payoutAccount: a.payoutAccount, payoutName: a.payoutName,
      },
    });
    await audit(actor, "TICKET_CLAIM_CREATED", "ticket", claim.id, null, claim, tx);
    return claim;
  });
}

export async function reviewClaim(claimId: number, approve: boolean, reviewNote: string | null, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const kunci = await prisma.ticketClaim.findUnique({ where: { id: claimId }, select: { ticketQuotaId: true } });
    if (kunci?.ticketQuotaId) await tx.$queryRaw`SELECT id FROM ticket_quotas WHERE id = ${kunci.ticketQuotaId} FOR UPDATE`;
    const claim = await tx.ticketClaim.findUniqueOrThrow({ where: { id: claimId }, include: { affiliate: true } });
    const n = await tx.ticketClaim.updateMany({
      where: { id: claimId, status: "PENDING" },
      data: { status: approve ? "APPROVED" : "REJECTED", reviewNote, reviewedBy: actor?.name ?? "SYSTEM", reviewedAt: new Date() },
    });
    if (n.count === 0) throw new Error("Klaim sudah diproses sebelumnya.");
    if (approve && claim.ticketQuotaId) {
      const dariKlaim = { ticketQuotaId: claim.ticketQuotaId, claimed: false, channel: "AFFILIATE", createdAt: { lte: claim.createdAt }, order: { status: "PAID" as const } };
      // Penjualannya sudah dibayar lewat klaim lain atau di-refund setelah klaim diajukan: jangan dibayar.
      const sah = (await tx.ticketSale.findMany({ where: dariKlaim, select: { salePrice: true, quantity: true } })).reduce((a, s) => a + s.salePrice * s.quantity, 0);
      if (sah < claim.amount) throw new Error(`Penjualan yang masih bisa dicairkan tinggal Rp${sah.toLocaleString("id-ID")}, kurang dari nilai klaim (sudah dicairkan atau di-refund). Tolak klaim ini, lalu minta member mengajukan lagi.`);
      await tx.ticketSale.updateMany({
        where: dariKlaim,
        data: { claimed: true },
      });
    }
    await audit(actor, approve ? "TICKET_CLAIM_APPROVED" : "TICKET_CLAIM_REJECTED", "ticket", claimId, { status: "PENDING" }, { status: approve ? "APPROVED" : "REJECTED", reviewNote }, tx);
    await notify("COMMISSION", approve ? "Klaim tiket disetujui" : "Klaim tiket ditolak", `Klaim Rp${claim.amount.toLocaleString("id-ID")} milik ${claim.affiliate.name} ${approve ? "disetujui" : "ditolak"}.`, "/admin/tickets?tab=claims", tx);
  });
}

/** TICKET-013: laporan per jenis tiket. */
export async function ticketReport(eventId?: number) {
  const types = await prisma.ticketType.findMany({
    where: eventId ? { eventId } : {},
    include: { event: true },
    orderBy: [{ eventId: "desc" }, { id: "asc" }],
  });
  const sales = await prisma.ticketSale.groupBy({
    by: ["ticketTypeId", "channel"],
    where: { order: { status: "PAID" }, ...(eventId ? { ticketType: { eventId } } : {}) },
    _sum: { quantity: true, margin: true },
  });
  const revenueRows = await prisma.ticketSale.findMany({
    where: { order: { status: "PAID" }, ...(eventId ? { ticketType: { eventId } } : {}) },
    select: { ticketTypeId: true, quantity: true, salePrice: true },
  });
  const quotaRemaining = await prisma.ticketQuota.groupBy({
    by: ["ticketTypeId"],
    where: { status: "ACTIVE" },
    _sum: { remaining: true },
  });
  return types.map((t) => {
    const s = (ch: string) => sales.find((r) => r.ticketTypeId === t.id && r.channel === ch);
    const soldAffiliate = s("AFFILIATE")?._sum.quantity ?? 0;
    const soldCentral = s("CENTRAL")?._sum.quantity ?? 0;
    const margin = s("AFFILIATE")?._sum.margin ?? 0;
    const revenue = revenueRows.filter((r) => r.ticketTypeId === t.id).reduce((a, r) => a + r.quantity * r.salePrice, 0);
    return {
      type: t,
      soldAffiliate,
      soldCentral,
      margin,
      revenue,
      centralRemaining: centralAvailable(t),
      affiliateRemaining: quotaRemaining.find((q) => q.ticketTypeId === t.id)?._sum.remaining ?? 0,
    };
  });
}

/** Saldo event milik affiliate: hasil penjualan tiket lunas lewat kuotanya yang belum diklaim. */
export async function eventSaldo(affiliateId: number, eventId?: number) {
  const where = { affiliateId, channel: "AFFILIATE", order: { status: "PAID" as const }, ...(eventId ? { ticketType: { eventId } } : {}) };
  const [claimed, pendingClaims] = await Promise.all([
    prisma.ticketSale.aggregate({ where: { ...where, claimed: true }, _sum: { margin: true, quantity: true } }),
    prisma.ticketClaim.findMany({ where: { affiliateId, status: "PENDING", ...(eventId ? { ticketQuota: { ticketType: { eventId } } } : {}) }, select: { amount: true } }),
  ]);
  const rows = await prisma.ticketSale.findMany({ where: { ...where, claimed: false }, select: { salePrice: true, quantity: true, margin: true } });
  const unclaimed = rows.reduce((a, r) => a + r.salePrice * r.quantity, 0);
  return {
    /** Hasil penjualan belum diklaim (jumlah yang dibayarkan saat klaim disetujui). */
    unclaimed,
    unclaimedTickets: rows.reduce((a, r) => a + r.quantity, 0),
    unclaimedMargin: rows.reduce((a, r) => a + r.margin, 0),
    claimedTickets: claimed._sum.quantity ?? 0,
    pendingAmount: pendingClaims.reduce((a, c) => a + c.amount, 0),
  };
}

/** Status event yang tetap terlihat di portal member (event selesai tetap bisa dibuka untuk klaim saldo). */
export const MEMBER_EVENT_STATUS = ["PUBLISHED", "COMPLETED"] as const;

/** Event dianggap selesai bila admin menandainya Selesai, atau waktu selesainya sudah lewat. */
export function eventSelesai(ev: { status: string; startAt: Date; endAt: Date | null }, now = new Date()) {
  return ev.status === "COMPLETED" || (ev.endAt ?? ev.startAt) <= now;
}

/** Simpan rekening / e-wallet tujuan pencairan milik member (dipakai klaim berikutnya). */
export async function savePayout(affiliateId: number, p: Payout) {
  await prisma.affiliate.update({
    where: { id: affiliateId },
    data: { payoutType: p.type, payoutProvider: p.provider, payoutAccount: p.account, payoutName: p.name },
  });
}

/** Affiliate mengklaim saldo sebuah event; hanya setelah event berakhir. Satu klaim per kuota. */
export async function claimEventSaldo(affiliateId: number, eventId: number) {
  const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  if (event.status === "CANCELLED") throw new Error("Event dibatalkan; hubungi admin untuk penyelesaian saldo.");
  if (!eventSelesai(event)) throw new Error("Saldo event baru bisa diklaim setelah event selesai.");
  const quotas = await prisma.ticketQuota.findMany({
    where: { affiliateId, ticketType: { eventId }, sales: { some: { claimed: false, channel: "AFFILIATE", order: { status: "PAID" } } } },
    select: { id: true },
  });
  if (quotas.length === 0) throw new Error("Tidak ada saldo yang bisa diklaim untuk event ini.");
  let made = 0;
  let lastError = "";
  for (const q of quotas) {
    try { await createClaim(q.id, "Klaim diajukan member setelah event selesai.", null); made++; }
    catch (e) { lastError = e instanceof Error ? e.message : "Gagal."; }
  }
  if (made === 0) throw new Error(lastError || "Tidak ada klaim yang dibuat.");
  await notify("COMMISSION", "Klaim saldo event baru", `Member mengajukan klaim saldo event "${event.name}".`, "/admin/tickets?tab=claims");
  return made;
}

/** Event yang sudah selesai dan masih punya hasil penjualan belum diklaim milik affiliate. */
export async function claimableEvents(affiliateId: number) {
  const rows = await prisma.ticketSale.findMany({
    where: { affiliateId, channel: "AFFILIATE", claimed: false, order: { status: "PAID" } },
    select: { ticketType: { select: { event: { select: { id: true, status: true, startAt: true, endAt: true } } } } },
  });
  const now = new Date();
  const ids = new Set<number>();
  for (const r of rows) {
    const ev = r.ticketType.event;
    if (ev.status !== "CANCELLED" && eventSelesai(ev, now)) ids.add(ev.id);
  }
  return [...ids];
}

/** Ajukan klaim untuk semua event yang sudah selesai sekaligus (dari dashboard). */
export async function claimAllEventSaldo(affiliateId: number) {
  const ids = await claimableEvents(affiliateId);
  if (ids.length === 0) throw new Error("Belum ada saldo event yang bisa diklaim. Klaim dibuka setelah event selesai.");
  let made = 0;
  let lastError = "";
  for (const id of ids) {
    try { made += await claimEventSaldo(affiliateId, id); }
    catch (e) { lastError = e instanceof Error ? e.message : "Gagal."; }
  }
  if (made === 0) throw new Error(lastError || "Tidak ada klaim yang dibuat.");
  return made;
}

// ------------------------------------------------------------------ SISA TIKET (POOL) ANTAR-AFFILIATE

type Db = Tx | typeof prisma;
const NOT_ACTIVE_ORDER = ["CANCELLED", "FAILED", "REFUNDED"] as const;

/** Waktu mulai pembelian sisa tiket: H-N sebelum acara (N dari pengaturan event; 0 = selalu dibuka). */
export const poolOpenAt = (e: { startAt: Date; poolOpenDaysBefore: number }) =>
  e.poolOpenDaysBefore > 0 ? new Date(e.startAt.getTime() - e.poolOpenDaysBefore * 86_400_000) : new Date(0);
export const poolOpenLabel = (e: { startAt: Date; poolOpenDaysBefore: number }) =>
  `H-${e.poolOpenDaysBefore} (${poolOpenAt(e).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric" })})`;

/** Jumlah tiket pada pesanan waiting list affiliate yang belum dialihkan ke kuota apa pun. */
export async function waitlistBacklog(affiliateId: number, ticketTypeId: number, db: Db = prisma) {
  const r = await db.order.aggregate({
    where: { type: "TICKET", waitlistAffiliateId: affiliateId, ticketTypeId, ticketQuotaId: null, status: { notIn: [...NOT_ACTIVE_ORDER] } },
    _sum: { quantity: true },
  });
  return r._sum.quantity ?? 0;
}

/** Sisa tiket belum terjual milik affiliate LAIN (kuota aktif) untuk satu jenis tiket. */
export async function poolAvailable(ticketTypeId: number, excludeAffiliateId: number, db: Db = prisma) {
  const r = await db.ticketQuota.aggregate({
    where: { ticketTypeId, status: "ACTIVE", remaining: { gt: 0 }, affiliateId: { not: excludeAffiliateId } },
    _sum: { remaining: true },
  });
  return r._sum.remaining ?? 0;
}

/** Ringkasan per jenis tiket untuk halaman event affiliate: sisa pool, waiting list milik sendiri, dan batas beli. */
export async function poolOverview(affiliateId: number, eventId: number) {
  const types = await prisma.ticketType.findMany({ where: { eventId, isActive: true }, orderBy: { id: "asc" } });
  const rows = await Promise.all(types.map(async (t) => {
    const [pool, backlog] = await Promise.all([poolAvailable(t.id, affiliateId), waitlistBacklog(affiliateId, t.id)]);
    return { id: t.id, name: t.name, price: t.affiliatePrice, normalPrice: t.normalPrice, pool, backlog, max: Math.max(0, Math.min(pool, backlog)) };
  }));
  return rows;
}

/**
 * Slot untuk pembeli lewat link member yang kuotanya habis (masuk waiting list member itu).
 * = sisa stok pusat + sisa tiket member LAIN yang belum terjual − antrian waiting list yang belum dapat tiket.
 * Contoh: sisa tiket member lain 1 → hanya 1 orang lagi yang bisa daftar; orang berikutnya "slot penuh".
 */
export async function waitlistSlot(ticketTypeId: number, affiliateId: number, db: Db = prisma) {
  const [tt, pool, antre] = await Promise.all([
    db.ticketType.findUnique({ where: { id: ticketTypeId }, select: { stock: true, allocated: true, soldCentral: true } }),
    poolAvailable(ticketTypeId, affiliateId, db),
    // Pesanan waiting list (semua member) yang belum punya tiket: sudah "memesan" slot yang sama.
    db.order.aggregate({
      where: { type: "TICKET", ticketTypeId, waitlistAffiliateId: { not: null }, ticketQuotaId: null, status: { notIn: [...NOT_ACTIVE_ORDER] }, ticketSales: { none: {} } },
      _sum: { quantity: true },
    }),
  ]);
  if (!tt) return 0;
  return Math.max(0, centralAvailable(tt) + pool - (antre._sum.quantity ?? 0));
}
