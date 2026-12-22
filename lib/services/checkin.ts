import "server-only";
import { randomBytes } from "crypto";
import { prisma } from "../db";
import { normalizeWa } from "../utils";
import { isianPeserta, type IsianPeserta } from "../event-form";

/**
 * Absensi event lewat QR: peserta scan QR di lokasi → /absen/{token} → isi email (atau WhatsApp)
 * → data cocok → konfirmasi → status peserta jadi ATTENDED + jam hadir.
 *
 * Kolom baru (checkinToken, checkinMode, attendedAt, attendedVia) dibaca/ditulis dengan SQL langsung
 * supaya tetap jalan walau server dev belum di-restart setelah `prisma generate`.
 */

export type CheckinMode = "auto" | "open" | "closed";
export const CHECKIN_MODE_LABEL: Record<CheckinMode, string> = {
  auto: "Otomatis (2 jam sebelum mulai s.d. selesai)",
  open: "Dibuka sekarang",
  closed: "Ditutup",
};
const BUKA_SEBELUM_MS = 2 * 3600_000;
const LAMA_DEFAULT_MS = 12 * 3600_000; // event tanpa jam selesai dianggap berlangsung 12 jam

/** Email dirapikan: tanpa spasi (termasuk di tengah), huruf kecil semua. */
export const rapikanEmail = (v: string) => v.replace(/\s+/g, "").toLowerCase();

const tokenBaru = () => randomBytes(12).toString("base64url");

export type CheckinEvent = {
  id: number; name: string; startAt: Date; endAt: Date | null; location: string | null;
  mode: CheckinMode; token: string | null;
};

type EventRaw = { id: number; name: string; startAt: Date; endAt: Date | null; location: string | null; checkinMode: string | null; checkinToken: string | null };
const keEvent = (r: EventRaw): CheckinEvent => ({
  id: r.id, name: r.name, startAt: new Date(r.startAt), endAt: r.endAt ? new Date(r.endAt) : null, location: r.location,
  mode: (["auto", "open", "closed"].includes(r.checkinMode ?? "") ? r.checkinMode : "auto") as CheckinMode,
  token: r.checkinToken,
});

export async function eventDariToken(token: string): Promise<CheckinEvent | null> {
  if (!/^[\w-]{8,40}$/.test(token)) return null;
  const rows = await prisma.$queryRaw<EventRaw[]>`
    SELECT id, name, startAt, endAt, location, checkinMode, checkinToken FROM events
    WHERE checkinToken = ${token} AND status IN ('PUBLISHED', 'COMPLETED') LIMIT 1`;
  return rows[0] ? keEvent(rows[0]) : null;
}

/** Info absensi untuk admin. Token dibuat otomatis saat pertama kali dibuka. */
export async function checkinAdmin(eventId: number): Promise<CheckinEvent | null> {
  const ambil = () => prisma.$queryRaw<EventRaw[]>`
    SELECT id, name, startAt, endAt, location, checkinMode, checkinToken FROM events WHERE id = ${eventId} LIMIT 1`;
  let [r] = await ambil();
  if (!r) return null;
  if (!r.checkinToken) {
    await prisma.$executeRaw`UPDATE events SET checkinToken = ${tokenBaru()} WHERE id = ${eventId} AND checkinToken IS NULL`;
    [r] = await ambil();
  }
  return keEvent(r);
}

export async function gantiTokenCheckin(eventId: number) {
  await prisma.$executeRaw`UPDATE events SET checkinToken = ${tokenBaru()} WHERE id = ${eventId}`;
}
export async function setModeCheckin(eventId: number, mode: CheckinMode) {
  await prisma.$executeRaw`UPDATE events SET checkinMode = ${mode} WHERE id = ${eventId}`;
}

/** Status absensi saat ini: terbuka atau tidak, plus pesan untuk peserta. */
export function statusCheckin(e: CheckinEvent, now = new Date()): { buka: boolean; pesan: string | null; bukaPada?: Date } {
  if (e.mode === "open") return { buka: true, pesan: null };
  if (e.mode === "closed") return { buka: false, pesan: "Absensi sedang ditutup oleh panitia." };
  const mulai = new Date(e.startAt.getTime() - BUKA_SEBELUM_MS);
  const selesai = e.endAt ?? new Date(e.startAt.getTime() + LAMA_DEFAULT_MS);
  if (now < mulai) return { buka: false, pesan: "Absensi belum dibuka.", bukaPada: mulai };
  if (now > selesai) return { buka: false, pesan: "Absensi sudah ditutup karena event telah selesai." };
  return { buka: true, pesan: null };
}

// ---------------------------------------------------------------- pencarian & konfirmasi peserta
const samarkanWa = (wa: string) => (wa.length > 7 ? `${wa.slice(0, 4)}****${wa.slice(-4)}` : "****");

export type PesertaCheckin = {
  id: number; name: string; email: string | null; waSamar: string; gender: string | null;
  kota: string | null; ticketCode: string | null; status: string; attendedAt: string | null;
  /** Isian lengkap sesuai form pendaftaran event (label & urutan dari admin). */
  isian: IsianPeserta[];
};

type Cari = { cara: "email"; nilai: string } | { cara: "wa"; nilai: string };

async function jamHadir(ids: number[]) {
  if (!ids.length) return new Map<number, Date | null>();
  const rows = await prisma.$queryRawUnsafe<{ id: number; attendedAt: Date | null }[]>(
    `SELECT id, attendedAt FROM event_participants WHERE id IN (${ids.map(() => "?").join(",")})`, ...ids);
  return new Map(rows.map((r) => [r.id, r.attendedAt ? new Date(r.attendedAt) : null]));
}

function cocok(p: { email: string | null; whatsapp: string }, c: Cari) {
  if (c.cara === "email") return Boolean(p.email) && rapikanEmail(p.email!) === rapikanEmail(c.nilai);
  return normalizeWa(p.whatsapp) === normalizeWa(c.nilai);
}

/**
 * Cari peserta event berdasarkan email (huruf besar/kecil & spasi diabaikan) atau nomor WhatsApp.
 * Mengembalikan data lengkap sesuai form pendaftaran event (atas permintaan pemilik), agar peserta bisa mengecek datanya.
 */
export async function cariPeserta(eventId: number, c: Cari): Promise<{ hasil: PesertaCheckin[]; menungguBayar: boolean }> {
  const [all, ev] = await Promise.all([
    prisma.eventParticipant.findMany({
      where: { eventId },
      select: { id: true, name: true, email: true, whatsapp: true, gender: true, regency: true, province: true, district: true, address: true, motivation: true, extra: true, ticketCode: true, status: true },
    }),
    prisma.event.findUnique({ where: { id: eventId }, select: { formConfig: true } }),
  ]);
  const ketemu = all.filter((p) => cocok(p, c));
  const jam = await jamHadir(ketemu.map((p) => p.id));
  const hasil = ketemu.map((p) => ({
    id: p.id, name: p.name, email: p.email, waSamar: samarkanWa(p.whatsapp),
    gender: p.gender === "L" ? "Laki-laki" : p.gender === "P" ? "Perempuan" : p.gender,
    kota: [p.regency, p.province].filter(Boolean).join(", ") || null,
    ticketCode: p.ticketCode, status: p.status, attendedAt: jam.get(p.id)?.toISOString() ?? null,
    isian: isianPeserta(ev?.formConfig, p),
  }));
  let menungguBayar = false;
  if (!hasil.length) {
    // Belum jadi peserta: mungkin tiketnya masih menunggu pembayaran / verifikasi.
    const orders = await prisma.order.findMany({
      where: { type: "TICKET", status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] }, ticketType: { eventId } },
      select: { customerEmail: true, customerWhatsapp: true },
    });
    menungguBayar = orders.some((o) => cocok({ email: o.customerEmail, whatsapp: o.customerWhatsapp }, c));
  }
  return { hasil, menungguBayar };
}

/** Catat hadir. Bukti (email/WA) dicek ulang di server. Sudah hadir → tidak diubah, kembalikan jam hadir lama. */
export async function konfirmasiHadir(eventId: number, participantId: number, c: Cari): Promise<{ ok: true; attendedAt: string; sudah: boolean; name: string } | { ok: false; error: string }> {
  const p = await prisma.eventParticipant.findFirst({ where: { id: participantId, eventId }, select: { id: true, name: true, email: true, whatsapp: true, status: true } });
  if (!p || !cocok(p, c)) return { ok: false, error: "Data peserta tidak ditemukan." };
  if (p.status === "CANCELLED") return { ok: false, error: "Pendaftaran ini sudah dibatalkan. Silakan hubungi panitia." };
  if (p.status === "ATTENDED") {
    const jam = (await jamHadir([p.id])).get(p.id);
    return { ok: true, attendedAt: (jam ?? new Date()).toISOString(), sudah: true, name: p.name };
  }
  const now = new Date();
  await prisma.$executeRaw`
    UPDATE event_participants SET status = 'ATTENDED', attendedAt = ${now}, attendedVia = 'QR'
    WHERE id = ${p.id} AND status = 'REGISTERED'`;
  return { ok: true, attendedAt: now.toISOString(), sudah: false, name: p.name };
}

/** Jam hadir & cara hadir untuk tabel admin. */
export async function kehadiranPeserta(eventId: number) {
  const rows = await prisma.$queryRaw<{ id: number; attendedAt: Date | null; attendedVia: string | null }[]>`
    SELECT id, attendedAt, attendedVia FROM event_participants WHERE eventId = ${eventId} AND attendedAt IS NOT NULL`;
  return new Map(rows.map((r) => [r.id, { at: new Date(r.attendedAt!), via: r.attendedVia }]));
}

/** Dipanggil saat admin / panitia mengubah status manual: isi / hapus jam hadir. */
export async function catatHadirManual(participantId: number, status: string, via: "ADMIN" | "PANITIA" = "ADMIN") {
  if (status === "ATTENDED") await prisma.$executeRaw`UPDATE event_participants SET attendedAt = COALESCE(attendedAt, ${new Date()}), attendedVia = COALESCE(attendedVia, ${via}) WHERE id = ${participantId}`;
  else await prisma.$executeRaw`UPDATE event_participants SET attendedAt = NULL, attendedVia = NULL WHERE id = ${participantId}`;
}
