"use server";

import { clientIp, rateLimit } from "@/lib/rate-limit";
import { cariPeserta, eventDariToken, konfirmasiHadir, statusCheckin, type PesertaCheckin } from "@/lib/services/checkin";

type Cara = "email" | "wa";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Cek nilai input sebelum ke database. */
function bersihkan(cara: Cara, nilai: string): string | null {
  const v = String(nilai ?? "").slice(0, 200);
  if (cara === "email") { const e = v.replace(/\s+/g, ""); return EMAIL_RE.test(e) ? e : null; }
  const d = v.replace(/\D/g, "");
  return d.length >= 9 && d.length <= 15 ? d : null;
}

async function siapkan(token: string) {
  const ev = await eventDariToken(token);
  if (!ev) return { error: "Link absensi tidak berlaku. Scan ulang QR yang dipasang panitia." } as const;
  const st = statusCheckin(ev);
  if (!st.buka) return { error: st.pesan ?? "Absensi ditutup." } as const;
  return { ev } as const;
}

export type CariHasil =
  | { ok: true; peserta: PesertaCheckin[] }
  | { ok: false; error: string; kode?: "tidak_ada" | "menunggu_bayar" | "format" | "tutup" };

export async function cariPesertaAction(token: string, cara: Cara, nilai: string): Promise<CariHasil> {
  try {
    rateLimit(`absen-cari:${await clientIp()}`, 40, 10 * 60_000);
    const v = bersihkan(cara, nilai);
    if (!v) return { ok: false, kode: "format", error: cara === "email" ? "Format email belum benar." : "Nomor WhatsApp belum benar." };
    const s = await siapkan(token);
    if ("error" in s) return { ok: false, kode: "tutup", error: s.error! };
    const { hasil, menungguBayar } = await cariPeserta(s.ev.id, { cara, nilai: v });
    if (hasil.length) return { ok: true, peserta: hasil };
    if (menungguBayar) return { ok: false, kode: "menunggu_bayar", error: "Pembayaran tiket Anda belum selesai. Silakan ke meja panitia." };
    return { ok: false, kode: "tidak_ada", error: cara === "email" ? "Email ini belum terdaftar di event ini." : "Nomor ini belum terdaftar di event ini." };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.message.startsWith("Terlalu banyak") ? e.message : "Terjadi kesalahan. Coba lagi." };
  }
}

export type KonfirmasiHasil = { ok: true; attendedAt: string; sudah: boolean; name: string } | { ok: false; error: string };

export async function konfirmasiHadirAction(token: string, participantId: number, cara: Cara, nilai: string): Promise<KonfirmasiHasil> {
  try {
    rateLimit(`absen-ok:${await clientIp()}`, 30, 10 * 60_000);
    const v = bersihkan(cara, nilai);
    if (!v) return { ok: false, error: "Data tidak valid." };
    const s = await siapkan(token);
    if ("error" in s) return { ok: false, error: s.error! };
    return await konfirmasiHadir(s.ev.id, Number(participantId) || 0, { cara, nilai: v });
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.message.startsWith("Terlalu banyak") ? e.message : "Terjadi kesalahan. Coba lagi." };
  }
}
