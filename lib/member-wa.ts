import { prisma } from "@/lib/db";
import { rupiah } from "@/lib/format";
import { getWaSettings } from "@/lib/wa-notif";
import { getWaSnapshot, sendWaText } from "@/lib/whatsapp";
import { isiTemplate, type MemberLeadEvent } from "@/lib/notif-template";

/**
 * WhatsApp ke member saat ada pendaftar lewat link promosinya:
 *  - pendaftar program (lead baru, termasuk dari webhook BDK)
 *  - pendaftar event gratis
 *  - pesanan tiket event berbayar (saat dibuat & saat lunas)
 *
 * Syarat kirim: WA terhubung, notifikasi WA aktif, saklar "notifikasi ke member" aktif (admin),
 * dan member tidak mematikan `waNotifPendaftar` / jenis notifikasinya (`waNotifNonaktif`). Tiap kejadian hanya dikirim sekali.
 * Semua fungsi "fire and forget": tidak pernah melempar error dan dipanggil setelah transaksi selesai.
 */

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100").replace(/\/+$/, "");
const isi = (v: string | null | undefined) => v?.trim() || "-";
const nomor = (wa: string) => (wa.startsWith("62") ? `+${wa}` : wa);

const jadwalEvent = (d: Date) =>
  `${d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", year: "numeric" })}, ${d
    .toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })
    .replace(".", ":")} WIB`;

// Antrean global: pesan dikirim satu per satu (sendWaText sudah memberi jeda), supaya lonjakan
// pendaftar tidak membuat banyak pengiriman paralel yang terlihat seperti spam.
const g = globalThis as typeof globalThis & { __memberWaQueue?: Promise<void> };
function antre(job: () => Promise<void>) {
  const next = (g.__memberWaQueue ?? Promise.resolve()).then(job).catch((e) => {
    console.error("[member-wa] gagal kirim:", e instanceof Error ? e.message : e);
  });
  g.__memberWaQueue = next;
  return next;
}

/** Penanda "sudah dikabari" (tabel settings, pola sama dengan order-notif) agar tidak terkirim dua kali. */
async function claim(key: string) {
  try {
    await prisma.setting.create({ data: { key, value: new Date().toISOString() } });
    return true;
  } catch {
    return false;
  }
}

async function kirim(event: MemberLeadEvent, affiliateId: number, kunci: string, vars: Record<string, string>) {
  try {
    const s = await getWaSettings();
    if (!s.enabled || !s.memberNotif || getWaSnapshot().status !== "connected") return;
    const aff = await prisma.affiliate.findUnique({
      where: { id: affiliateId },
      select: { name: true, whatsapp: true, status: true, waNotifPendaftar: true, waNotifNonaktif: true },
    });
    if (!aff || aff.status !== "APPROVED" || !aff.waNotifPendaftar || !aff.whatsapp) return;
    if (aff.waNotifNonaktif?.split(",").includes(event)) return; // jenis ini dimatikan member
    const text = isiTemplate(s.messages[event], { nama_member: aff.name, ...vars });
    if (!text) return;
    if (!(await claim(`notif_m_${kunci}`))) return;
    await antre(async () => {
      await sendWaText([aff.whatsapp], text);
    });
  } catch (e) {
    console.error(`[member-wa] ${event}:`, e instanceof Error ? e.message : e);
  }
}

/** Lead program baru (landing page / webhook BDK) milik member `affiliateId`. */
export async function kabariLeadBaru(leadId: number, affiliateId: number) {
  try {
    const l = await prisma.lead.findUnique({ where: { id: leadId }, include: { product: { select: { name: true, code: true } } } });
    if (!l) return;
    await kirim("memberLead", affiliateId, `lead_${l.id}_${affiliateId}`, {
      nama: l.name,
      whatsapp: nomor(l.whatsapp),
      email: isi(l.email),
      kota: isi(l.city),
      program: l.product.name,
      link_portal: `${appUrl()}/member/program/${encodeURIComponent(l.product.code)}`,
    });
  } catch (e) {
    console.error("[member-wa] lead:", e instanceof Error ? e.message : e);
  }
}

/** Peserta event gratis yang mendaftar lewat link member. */
export async function kabariPesertaEvent(participantId: number) {
  try {
    const p = await prisma.eventParticipant.findUnique({
      where: { id: participantId },
      include: { event: { select: { id: true, name: true, startAt: true } } },
    });
    if (!p?.affiliateId) return;
    await kirim("memberEvent", p.affiliateId, `evp_${p.id}`, {
      nama: p.name,
      whatsapp: nomor(p.whatsapp),
      email: isi(p.email),
      event: p.event.name,
      jadwal: jadwalEvent(p.event.startAt),
      link_portal: `${appUrl()}/member/events/${p.event.id}`,
    });
  } catch (e) {
    console.error("[member-wa] event:", e instanceof Error ? e.message : e);
  }
}

async function kabariTiket(orderId: number, tahap: "order" | "lunas") {
  try {
    const o = await prisma.order.findUnique({
      where: { id: orderId },
      include: { ticketType: { select: { name: true, event: { select: { id: true, name: true, startAt: true } } } } },
    });
    if (!o || o.type !== "TICKET" || !o.ticketType) return;
    if (tahap === "lunas" && o.status !== "PAID") return;
    // Order lewat kuota member → affiliateId; kuota member habis → waiting list member itu.
    const penerima = o.affiliateId ?? o.waitlistAffiliateId;
    if (!penerima) return;
    const ev = o.ticketType.event;
    await kirim(tahap === "order" ? "memberTiketOrder" : "memberTiketLunas", penerima, `tiket_${tahap}_${o.id}`, {
      nama: o.customerName,
      whatsapp: nomor(o.customerWhatsapp),
      email: isi(o.customerEmail),
      event: ev.name,
      jadwal: jadwalEvent(ev.startAt),
      tiket: `${o.ticketType.name}${o.quantity > 1 ? ` × ${o.quantity}` : ""}`,
      invoice: o.orderNo,
      total: rupiah(o.totalAmount),
      link_portal: `${appUrl()}/member/events/${ev.id}`,
    });
  } catch (e) {
    console.error(`[member-wa] tiket ${tahap}:`, e instanceof Error ? e.message : e);
  }
}

/** Pesanan tiket baru (menunggu pembayaran) lewat link member. */
export const kabariTiketOrder = (orderId: number) => kabariTiket(orderId, "order");
/** Pesanan tiket dari link member sudah lunas. */
export const kabariTiketLunas = (orderId: number) => kabariTiket(orderId, "lunas");
