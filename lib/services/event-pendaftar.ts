import type { Prisma } from "@prisma/client";
import { prisma } from "../db";

/**
 * Status pendaftar event dari awal sampai akhir:
 *   belum bayar → menunggu verifikasi → (lunas, belum jadi peserta) → peserta → batal.
 * Pendaftar event berbayar baru tercatat di event_participants setelah lunas, jadi tahap
 * sebelumnya dibaca dari orders.
 */
export type Tahap = "belum-bayar" | "verifikasi" | "lunas" | "peserta" | "batal";

/** Sama dengan batas bayar di halaman invoice (/bayar). Status order tidak berubah saat lewat. */
const BATAS_BAYAR_MS = 24 * 3600 * 1000;

const orderSelect = {
  id: true, orderNo: true, type: true, status: true, quantity: true, totalAmount: true, kodeUnik: true, waitlistAffiliateId: true,
  customerName: true, customerWhatsapp: true, customerEmail: true, createdAt: true, paidAt: true, cancelledAt: true, cancelReason: true, refundedAt: true, refundReason: true,
  affiliate: { select: { name: true } },
  payments: { orderBy: { id: "desc" }, select: { id: true, method: true, amount: true, status: true, proofUrl: true, senderName: true, bankName: true, rejectReason: true, aiNote: true, createdAt: true } },
  ticketSales: { select: { ticketCode: true } },
} satisfies Prisma.OrderSelect;
const participantSelect = {
  id: true, name: true, whatsapp: true, email: true, status: true, ticketCode: true, affiliateId: true, createdAt: true, attendedAt: true,
} satisfies Prisma.EventParticipantSelect;

export type OrderRow = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;
export type ParticipantRow = Prisma.EventParticipantGetPayload<{ select: typeof participantSelect }>;

export type Pendaftar = {
  key: string;
  name: string;
  whatsapp: string;
  email: string | null;
  pembawa: string;
  tiket: number;
  nominal: number | null; // null = tanpa pembayaran (gratis / ditambah admin)
  order: { id: number; orderNo: string } | null;
  ticketCode: string | null;
  label: string;
  tone: "amber" | "violet" | "cyan" | "green" | "red" | "slate";
  catatan: string | null;
  waktu: Date;
  /** Batas waktu bayar; null bila tidak relevan. */
  batas: Date | null;
  lewatBatas: boolean;
  bukti: { id: number; url: string | null; amount: number; senderName: string | null; bankName: string | null; aiNote: string | null } | null;
};

const wa = (s: string) => s.replace(/\D/g, "").replace(/^0/, "62");

export function kelompokkanPendaftar(orders: OrderRow[], participants: ParticipantRow[], namaMember: Map<number, string>, now = Date.now()): Record<Tahap, Pendaftar[]> {
  const out: Record<Tahap, Pendaftar[]> = { "belum-bayar": [], verifikasi: [], lunas: [], peserta: [], batal: [] };

  // Tiket lebih dari satu memakai kode "KODE-1", "KODE-2", dst.
  const kodeKeOrder = new Map<string, OrderRow>();
  for (const o of orders) for (const s of o.ticketSales) {
    kodeKeOrder.set(s.ticketCode, o);
    for (let i = 1; i <= o.quantity; i++) kodeKeOrder.set(`${s.ticketCode}-${i}`, o);
  }
  const orderBerpeserta = new Set<number>();
  for (const p of participants) {
    const o = p.ticketCode ? kodeKeOrder.get(p.ticketCode) : undefined;
    if (o) orderBerpeserta.add(o.id);
    const batal = p.status === "CANCELLED", hadir = p.status === "ATTENDED", refund = o?.status === "REFUNDED";
    out[batal ? "batal" : "peserta"].push({
      key: `p${p.id}`, name: p.name, whatsapp: p.whatsapp, email: p.email,
      pembawa: p.affiliateId ? namaMember.get(p.affiliateId) ?? `Member #${p.affiliateId}` : "Pusat",
      tiket: 1, nominal: o ? Math.round(o.totalAmount / Math.max(1, o.quantity)) : null, order: o ? { id: o.id, orderNo: o.orderNo } : null, ticketCode: p.ticketCode,
      label: batal ? "Peserta dibatalkan" : hadir ? "Hadir" : "Terdaftar", tone: batal ? "red" : hadir ? "green" : "cyan",
      catatan: refund ? "Pembayaran sudah di-refund" : null,
      waktu: p.createdAt, batas: null, lewatBatas: false, bukti: null,
    });
  }

  const lewat = (o: OrderRow) => o.status === "PENDING_PAYMENT" && now > o.createdAt.getTime() + BATAS_BAYAR_MS;
  // Nomor yang pendaftarannya masih berjalan / sudah jadi peserta: invoice lamanya yang kedaluwarsa tidak perlu ditagih lagi.
  const aktif = new Set([
    ...participants.filter((p) => p.status !== "CANCELLED").map((p) => wa(p.whatsapp)),
    ...orders.filter((o) => o.type === "TICKET" && (o.status === "PAID" || o.status === "PENDING_VERIFICATION" || (o.status === "PENDING_PAYMENT" && !lewat(o)))).map((o) => wa(o.customerWhatsapp)),
  ]);

  for (const o of orders) {
    const kuota = o.type === "TICKET_QUOTA";
    const base = {
      key: `o${o.id}`, name: o.customerName, whatsapp: o.customerWhatsapp, email: o.customerEmail, pembawa: o.affiliate?.name ?? "Pusat",
      tiket: o.quantity, nominal: o.totalAmount, order: { id: o.id, orderNo: o.orderNo }, ticketCode: null, waktu: o.createdAt, batas: null, lewatBatas: false, bukti: null,
    };
    // Pembelian kuota oleh member bukan pendaftar; hanya ikut di antrean verifikasi supaya buktinya tidak terlewat.
    if (kuota && o.status !== "PENDING_VERIFICATION") continue;
    // Penjualan sisa tiket antar member (dicatat sistem), bukan pendaftar.
    if (o.customerName.startsWith("Dibeli member ")) continue;

    if (o.status === "PENDING_PAYMENT") {
      const last = o.payments.find((p) => p.method === "MANUAL");
      const ditolak = last?.status === "REJECTED";
      const kedaluwarsa = lewat(o);
      if (kedaluwarsa && aktif.has(wa(o.customerWhatsapp))) {
        out.batal.push({ ...base, label: "Sudah daftar ulang", tone: "slate", catatan: "Invoice lama lewat batas bayar" });
        continue;
      }
      out["belum-bayar"].push({
        ...base, nominal: o.totalAmount + o.kodeUnik,
        label: kedaluwarsa ? "Lewat batas bayar" : ditolak ? "Bukti ditolak" : "Belum bayar",
        tone: kedaluwarsa ? "slate" : ditolak ? "red" : "amber",
        catatan: ditolak ? last?.rejectReason ?? "Perlu kirim ulang bukti" : null,
        batas: new Date(o.createdAt.getTime() + BATAS_BAYAR_MS), lewatBatas: kedaluwarsa,
      });
    } else if (o.status === "PENDING_VERIFICATION") {
      const p = o.payments.find((x) => x.method === "MANUAL" && x.status === "PENDING_VERIFICATION");
      out.verifikasi.push({
        ...base, nominal: p?.amount ?? o.totalAmount + o.kodeUnik, waktu: p?.createdAt ?? o.createdAt,
        label: kuota ? "Beli kuota member" : "Menunggu verifikasi", tone: "violet", catatan: null,
        bukti: p ? { id: p.id, url: p.proofUrl, amount: p.amount, senderName: p.senderName, bankName: p.bankName, aiNote: p.aiNote } : null,
      });
    } else if (o.status === "PAID") {
      if (orderBerpeserta.has(o.id)) continue; // sudah tampil sebagai peserta
      const waktu = o.paidAt ?? o.createdAt;
      if (o.ticketSales.length === 0) out.lunas.push({ ...base, waktu, label: "Menunggu tiket", tone: "amber", catatan: "Stok tiket habis saat disetujui" });
      // Tiketnya sudah pernah terbit tetapi pesertanya tidak ada lagi = dihapus admin. Tetap tercatat karena uangnya sudah masuk.
      else out.batal.push({ ...base, waktu, label: "Peserta dihapus", tone: "slate", catatan: "Sudah lunas, pembayarannya belum di-refund" });
    } else if (!orderBerpeserta.has(o.id)) {
      const refund = o.status === "REFUNDED";
      out.batal.push({
        ...base, waktu: o.cancelledAt ?? o.refundedAt ?? o.createdAt, label: refund ? "Di-refund" : o.status === "FAILED" ? "Pembayaran gagal" : "Dibatalkan", tone: refund ? "slate" : "red",
        catatan: refund ? o.refundReason : o.cancelReason,
      });
    }
  }

  const lama = (a: Pendaftar, b: Pendaftar) => a.waktu.getTime() - b.waktu.getTime();
  out.verifikasi.sort(lama); // paling lama menunggu di atas
  out["belum-bayar"].sort((a, b) => Number(a.lewatBatas) - Number(b.lewatBatas) || lama(b, a));
  for (const k of ["lunas", "peserta", "batal"] as const) out[k].sort((a, b) => lama(b, a));
  return out;
}

export async function statusPendaftar(eventId: number, denganPembayaran: boolean) {
  const [orders, participants] = await Promise.all([
    // Data pembayaran hanya untuk admin yang boleh melihat modul pembayaran.
    denganPembayaran ? prisma.order.findMany({ where: { type: { in: ["TICKET", "TICKET_QUOTA"] }, ticketType: { eventId } }, select: orderSelect }) : Promise.resolve([]),
    prisma.eventParticipant.findMany({ where: { eventId }, select: participantSelect }),
  ]);
  const ids = [...new Set(participants.map((p) => p.affiliateId).filter((x): x is number => x != null))];
  const affs = ids.length ? await prisma.affiliate.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : [];
  return kelompokkanPendaftar(orders, participants, new Map(affs.map((a) => [a.id, a.name])));
}

export type BuktiBayar = { url: string | null; ket: string };

/** Bukti pembayaran yang disetujui per kode tiket peserta (kunci = ticketCode peserta). Peserta gratis / ditambah admin tidak ada di sini. */
export async function buktiPeserta(ticketCodes: (string | null)[]): Promise<Map<string, BuktiBayar>> {
  // Pesanan lebih dari satu tiket: peserta memakai "T-XXXX-1", "T-XXXX-2", sedangkan penjualannya "T-XXXX".
  const induk = new Map(ticketCodes.filter((c): c is string => !!c).map((c) => [c, c.replace(/^(T-[^-]+)-\d+$/, "$1")]));
  if (!induk.size) return new Map();
  const sales = await prisma.ticketSale.findMany({
    where: { ticketCode: { in: [...new Set(induk.values())] } },
    select: { ticketCode: true, order: { select: { payments: { where: { status: { in: ["PAID", "REFUNDED"] } }, orderBy: { id: "desc" }, select: { method: true, proofUrl: true, senderName: true, bankName: true } } } } },
  });
  const perKode = new Map<string, BuktiBayar>();
  for (const s of sales) {
    const pays = s.order?.payments ?? [];
    const p = pays.find((x) => x.proofUrl) ?? pays[0];
    if (!p) continue;
    const pengirim = [p.senderName, p.bankName].filter(Boolean).join(" · ");
    perKode.set(s.ticketCode, { url: p.proofUrl, ket: p.proofUrl ? pengirim : p.method === "GATEWAY" ? "Bayar lewat gateway" : `Dicatat admin${pengirim ? `: ${pengirim}` : ""}` });
  }
  const out = new Map<string, BuktiBayar>();
  for (const [kode, k] of induk) { const b = perKode.get(k); if (b) out.set(kode, b); }
  return out;
}
