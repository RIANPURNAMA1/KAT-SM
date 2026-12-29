import { prisma } from "../db";
import { bdkConfigured, bdkMatching } from "../bdk";
import { rupiah } from "../format";
import { createTranslator } from "next-intl";
import { intlLocale, isLocale } from "@/i18n/config";
import { loadMessages } from "@/i18n/messages";

/** Jenis notifikasi member (menentukan ikon & warna di UI). */
export type MemberNotifKind = "lead" | "bp_jadwal" | "bp_hadir" | "bp_absen" | "komisi" | "komisi_batal" | "tiket" | "klaim" | "event" | "panitia";
export type MemberNotif = { id: string; kind: MemberNotifKind; title: string; message: string; href: string | null; at: string };

const HARI = 30; // rentang notifikasi yang ditampilkan
const MAKS = 40;

/**
 * Feed notifikasi member, dirangkai dari data yang sudah ada (tanpa tabel baru):
 * pendaftar baru via link, jadwal & absensi BP (BDK), komisi, tiket terjual, klaim saldo event, event baru, ditunjuk jadi panitia event.
 * Status "sudah dibaca" disimpan di perangkat member (localStorage), bukan di server.
 *
 * `locale` ("id" | "en") menentukan bahasa judul, pesan, dan format tanggal.
 */
export async function memberNotifications(affiliateId: number, affiliateCode: string | null, locale: string = "id"): Promise<MemberNotif[]> {
  // Pesan dimuat langsung sesuai `locale` (tidak bergantung pada cookie request).
  const loc = isLocale(locale) ? locale : "id";
  const tr = createTranslator({ locale: loc, messages: await loadMessages(loc), namespace: "notif" }) as unknown as (key: string, values?: Record<string, string | number>) => string;
  // Sama dengan formatTanggal (lib/bdk-ui) tetapi mengikuti bahasa member: "Kamis, 17 Des 2026" / "Thursday, 17 Dec 2026".
  const tglBp = (tanggal: string) => new Date(`${tanggal}T00:00:00Z`).toLocaleDateString(intlLocale(locale), { timeZone: "UTC", weekday: "long", day: "numeric", month: "short", year: "numeric" });
  const sejak = new Date(Date.now() - HARI * 864e5);
  const out: MemberNotif[] = [];
  const push = (n: Omit<MemberNotif, "at"> & { at: Date | string | null }) => {
    if (!n.at) return;
    const t = new Date(n.at);
    if (Number.isNaN(+t) || t < sejak) return;
    out.push({ ...n, at: t.toISOString() });
  };

  const [bdkProduct, leads, commissions, sales, claims, events, committees] = await Promise.all([
    prisma.affiliateProduct.findFirst({ where: { affiliateId, product: { code: "BDK" } }, select: { productId: true } }),
    prisma.lead.findMany({ where: { affiliateId, createdAt: { gte: sejak } }, orderBy: { createdAt: "desc" }, take: MAKS, select: { id: true, name: true, createdAt: true, productId: true, product: { select: { name: true, code: true } } } }),
    prisma.commission.findMany({ where: { affiliateId, OR: [{ createdAt: { gte: sejak } }, { reversedAt: { gte: sejak } }] }, orderBy: { createdAt: "desc" }, take: MAKS, select: { id: true, amount: true, status: true, createdAt: true, reversedAt: true, reversalReason: true, product: { select: { name: true } }, order: { select: { customerName: true } } } }),
    prisma.ticketSale.findMany({ where: { affiliateId, createdAt: { gte: sejak } }, orderBy: { createdAt: "desc" }, take: MAKS, select: { id: true, buyerName: true, quantity: true, margin: true, createdAt: true, ticketType: { select: { event: { select: { id: true, name: true } } } } } }),
    prisma.ticketClaim.findMany({ where: { affiliateId, reviewedAt: { gte: sejak }, status: { in: ["APPROVED", "REJECTED"] } }, select: { id: true, amount: true, status: true, reviewedAt: true, reviewNote: true } }),
    prisma.event.findMany({ where: { status: "PUBLISHED", publishedAt: { gte: sejak }, startAt: { gte: new Date() } }, orderBy: { publishedAt: "desc" }, take: 10, select: { id: true, name: true, publishedAt: true, startAt: true } }),
    prisma.eventCommittee.findMany({ where: { affiliateId, createdAt: { gte: sejak }, event: { status: { not: "CANCELLED" } } }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, createdAt: true, event: { select: { id: true, name: true, startAt: true } } } }),
  ]);

  // Pendaftar program non-BDK dari tabel lead (BDK dibaca langsung dari sistem BDK di bawah agar tidak dobel)
  for (const l of leads) {
    if (bdkProduct && l.productId === bdkProduct.productId) continue;
    push({ id: `lead-${l.id}`, kind: "lead", title: tr("lead.title"), message: tr("lead.message", { name: l.name, program: l.product.name }), href: "/member/program", at: l.createdAt });
  }

  if (bdkProduct && bdkConfigured()) {
    try {
      const leadRows = await prisma.lead.findMany({ where: { affiliateId, productId: bdkProduct.productId }, select: { whatsapp: true, email: true, source: true, productId: true } });
      const rows = await bdkMatching(affiliateCode, leadRows);
      for (const r of rows) {
        push({ id: `bdk-${r.id}`, kind: "lead", title: tr("lead.title"), message: tr("lead.message", { name: r.nama, program: tr("bdkProgram") }), href: "/member", at: r.createdAt });
        const s = r.sesi;
        if (!s) continue;
        push({ id: `bdkj-${r.id}-${s.slotKey ?? s.tanggal}`, kind: "bp_jadwal", title: tr("bpSchedule.title"), message: tr("bpSchedule.message", { name: r.nama, date: tglBp(s.tanggal), time: s.jam }), href: "/member", at: s.dibuat });
        if (s.kehadiran === "hadir") {
          push({ id: `bdkh-${r.id}-${s.slotKey ?? s.tanggal}`, kind: "bp_hadir", title: tr("bpPresent.title"), message: tr(s.suhu ? "bpPresent.messageWithResult" : "bpPresent.message", { name: r.nama }), href: "/member", at: s.absenAt });
        } else if (s.kehadiran === "tidak_hadir") {
          push({ id: `bdkh-${r.id}-${s.slotKey ?? s.tanggal}`, kind: "bp_absen", title: tr("bpAbsent.title"), message: s.alasan ? tr("bpAbsent.messageReason", { name: r.nama, reason: s.alasan }) : tr("bpAbsent.message", { name: r.nama }), href: "/member", at: s.absenAt });
        }
      }
    } catch (e) { console.error("[member-notif bdk]", e); }
  }

  for (const c of commissions) {
    push({ id: `kom-${c.id}`, kind: "komisi", title: tr("commission.title"), message: tr("commission.message", { amount: rupiah(c.amount), customer: c.order.customerName, program: c.product.name }), href: "/member", at: c.createdAt });
    if (c.status === "REVERSED") push({ id: `komb-${c.id}`, kind: "komisi_batal", title: tr("commissionReversed.title"), message: c.reversalReason ? tr("commissionReversed.messageReason", { amount: rupiah(c.amount), program: c.product.name, reason: c.reversalReason }) : tr("commissionReversed.message", { amount: rupiah(c.amount), program: c.product.name }), href: "/member", at: c.reversedAt });
  }
  for (const t of sales) {
    const ev = t.ticketType.event;
    push({ id: `tik-${t.id}`, kind: "tiket", title: tr("ticket.title"), message: t.margin > 0 ? tr("ticket.messageMargin", { buyer: t.buyerName, qty: t.quantity, event: ev.name, margin: rupiah(t.margin) }) : tr("ticket.message", { buyer: t.buyerName, qty: t.quantity, event: ev.name }), href: `/member/events/${ev.id}`, at: t.createdAt });
  }
  for (const k of claims) {
    const ok = k.status === "APPROVED";
    push({ id: `klaim-${k.id}`, kind: "klaim", title: ok ? tr("claim.approvedTitle") : tr("claim.rejectedTitle"), message: tr(ok ? "claim.approved" : "claim.rejected", { amount: rupiah(k.amount) }) + (k.reviewNote ? tr("claim.noteSuffix", { note: k.reviewNote }) : ""), href: "/member", at: k.reviewedAt });
  }
  for (const e of events) {
    const tgl = e.startAt.toLocaleDateString(intlLocale(locale), { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });
    push({ id: `ev-${e.id}`, kind: "event", title: tr("event.title"), message: tr("event.message", { name: e.name, date: tgl }), href: `/member/events/${e.id}`, at: e.publishedAt });
  }
  for (const c of committees) {
    const tgl = c.event.startAt.toLocaleDateString(intlLocale(locale), { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });
    push({ id: `pan-${c.id}`, kind: "panitia", title: tr("committee.title"), message: tr("committee.message", { name: c.event.name, date: tgl }), href: `/member/events/${c.event.id}/peserta`, at: c.createdAt });
  }

  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAKS);
}
