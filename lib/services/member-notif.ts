import { prisma } from "../db";
import { bdkConfigured, bdkMatching } from "../bdk";
import { rupiah } from "../format";
import { formatTanggal } from "../bdk-ui/jadwal-format";

/** Jenis notifikasi member (menentukan ikon & warna di UI). */
export type MemberNotifKind = "lead" | "bp_jadwal" | "bp_hadir" | "bp_absen" | "komisi" | "komisi_batal" | "tiket" | "klaim" | "event";
export type MemberNotif = { id: string; kind: MemberNotifKind; title: string; message: string; href: string | null; at: string };

const HARI = 30; // rentang notifikasi yang ditampilkan
const MAKS = 40;

/**
 * Feed notifikasi member, dirangkai dari data yang sudah ada (tanpa tabel baru):
 * pendaftar baru via link, jadwal & absensi BP (BDK), komisi, tiket terjual, klaim saldo event, event baru.
 * Status "sudah dibaca" disimpan di perangkat member (localStorage), bukan di server.
 */
export async function memberNotifications(affiliateId: number, affiliateCode: string | null): Promise<MemberNotif[]> {
  const sejak = new Date(Date.now() - HARI * 864e5);
  const out: MemberNotif[] = [];
  const push = (n: Omit<MemberNotif, "at"> & { at: Date | string | null }) => {
    if (!n.at) return;
    const t = new Date(n.at);
    if (Number.isNaN(+t) || t < sejak) return;
    out.push({ ...n, at: t.toISOString() });
  };

  const [bdkProduct, leads, commissions, sales, claims, events] = await Promise.all([
    prisma.affiliateProduct.findFirst({ where: { affiliateId, product: { code: "BDK" } }, select: { productId: true } }),
    prisma.lead.findMany({ where: { affiliateId, createdAt: { gte: sejak } }, orderBy: { createdAt: "desc" }, take: MAKS, select: { id: true, name: true, createdAt: true, productId: true, product: { select: { name: true, code: true } } } }),
    prisma.commission.findMany({ where: { affiliateId, OR: [{ createdAt: { gte: sejak } }, { reversedAt: { gte: sejak } }] }, orderBy: { createdAt: "desc" }, take: MAKS, select: { id: true, amount: true, status: true, createdAt: true, reversedAt: true, reversalReason: true, product: { select: { name: true } }, order: { select: { customerName: true } } } }),
    prisma.ticketSale.findMany({ where: { affiliateId, createdAt: { gte: sejak } }, orderBy: { createdAt: "desc" }, take: MAKS, select: { id: true, buyerName: true, quantity: true, margin: true, createdAt: true, ticketType: { select: { event: { select: { id: true, name: true } } } } } }),
    prisma.ticketClaim.findMany({ where: { affiliateId, reviewedAt: { gte: sejak }, status: { in: ["APPROVED", "REJECTED"] } }, select: { id: true, amount: true, status: true, reviewedAt: true, reviewNote: true } }),
    prisma.event.findMany({ where: { status: "PUBLISHED", publishedAt: { gte: sejak }, startAt: { gte: new Date() } }, orderBy: { publishedAt: "desc" }, take: 10, select: { id: true, name: true, publishedAt: true, startAt: true } }),
  ]);

  // Pendaftar program non-BDK dari tabel lead (BDK dibaca langsung dari sistem BDK di bawah agar tidak dobel)
  for (const l of leads) {
    if (bdkProduct && l.productId === bdkProduct.productId) continue;
    push({ id: `lead-${l.id}`, kind: "lead", title: "Pendaftar baru 🎉", message: `${l.name} mendaftar ${l.product.name} lewat link Anda.`, href: "/member/program", at: l.createdAt });
  }

  if (bdkProduct && bdkConfigured()) {
    try {
      const leadRows = await prisma.lead.findMany({ where: { affiliateId, productId: bdkProduct.productId }, select: { whatsapp: true, email: true, source: true, productId: true } });
      const rows = await bdkMatching(affiliateCode, leadRows);
      for (const r of rows) {
        push({ id: `bdk-${r.id}`, kind: "lead", title: "Pendaftar baru 🎉", message: `${r.nama} mendaftar Bisnis di Korea lewat link Anda.`, href: "/member", at: r.createdAt });
        const s = r.sesi;
        if (!s) continue;
        push({ id: `bdkj-${r.id}-${s.slotKey ?? s.tanggal}`, kind: "bp_jadwal", title: "Jadwal BP dipilih", message: `${r.nama} memilih jadwal Business Presentation ${formatTanggal(s.tanggal)} pukul ${s.jam} WIB.`, href: "/member", at: s.dibuat });
        if (s.kehadiran === "hadir") {
          push({ id: `bdkh-${r.id}-${s.slotKey ?? s.tanggal}`, kind: "bp_hadir", title: "Peserta hadir BP ✅", message: `${r.nama} hadir di Business Presentation.${s.suhu ? " Hasil BP sudah diisi admin." : ""}`, href: "/member", at: s.absenAt });
        } else if (s.kehadiran === "tidak_hadir") {
          push({ id: `bdkh-${r.id}-${s.slotKey ?? s.tanggal}`, kind: "bp_absen", title: "Peserta tidak hadir BP", message: `${r.nama} tidak hadir di Business Presentation${s.alasan ? ` (${s.alasan})` : ""}. Yuk follow up.`, href: "/member", at: s.absenAt });
        }
      }
    } catch (e) { console.error("[member-notif bdk]", e); }
  }

  for (const c of commissions) {
    push({ id: `kom-${c.id}`, kind: "komisi", title: "Komisi masuk 💰", message: `${rupiah(c.amount)} dari ${c.order.customerName} (${c.product.name}).`, href: "/member", at: c.createdAt });
    if (c.status === "REVERSED") push({ id: `komb-${c.id}`, kind: "komisi_batal", title: "Komisi dibatalkan", message: `${rupiah(c.amount)} (${c.product.name})${c.reversalReason ? `: ${c.reversalReason}` : "."}`, href: "/member", at: c.reversedAt });
  }
  for (const t of sales) {
    const ev = t.ticketType.event;
    push({ id: `tik-${t.id}`, kind: "tiket", title: "Tiket terjual 🎟️", message: `${t.buyerName} membeli ${t.quantity} tiket ${ev.name}${t.margin > 0 ? ` · margin ${rupiah(t.margin)}` : ""}.`, href: `/member/events/${ev.id}`, at: t.createdAt });
  }
  for (const k of claims) {
    const ok = k.status === "APPROVED";
    push({ id: `klaim-${k.id}`, kind: "klaim", title: ok ? "Klaim saldo disetujui" : "Klaim saldo ditolak", message: `Klaim ${rupiah(k.amount)} ${ok ? "sudah disetujui dan diproses transfer." : "ditolak"}${k.reviewNote ? ` · ${k.reviewNote}` : ""}`, href: "/member", at: k.reviewedAt });
  }
  for (const e of events) {
    const tgl = e.startAt.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });
    push({ id: `ev-${e.id}`, kind: "event", title: "Event baru dibuka", message: `${e.name} · ${tgl}. Ajak calon peserta Anda!`, href: `/member/events/${e.id}`, at: e.publishedAt });
  }

  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAKS);
}
