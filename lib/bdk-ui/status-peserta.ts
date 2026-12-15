// Status Peserta otomatis, dihitung dari data yang sudah ada (bukan diisi manual).
// Aman dipakai di client maupun server (tanpa Prisma).

export type StatusPesertaKey = "leads" | "join" | "waiting" | "jadwal" | "hadir" | "tidak_hadir";

export const STATUS_PESERTA: Record<StatusPesertaKey, { label: string; tone: string }> = {
  leads: { label: "Leads", tone: "bg-slate-100 text-slate-600" },
  join: { label: "Join Program", tone: "bg-emerald-50 text-emerald-700" },
  waiting: { label: "Waiting List BP", tone: "bg-amber-50 text-amber-700" },
  jadwal: { label: "Jadwal BP", tone: "bg-brand-50 text-brand-600" },
  hadir: { label: "Hadir BP", tone: "bg-emerald-600 text-white" },
  tidak_hadir: { label: "Tidak Hadir BP", tone: "bg-rose-50 text-rose-700" },
};

/** Nilai kolom `kehadiran` di jadwal_sesi. */
export const KEHADIRAN = ["", "hadir", "tidak_hadir"] as const;
export type Kehadiran = (typeof KEHADIRAN)[number];

/** Jadwal yang masih berlaku (belum dibatalkan/ditolak). */
const JADWAL_AKTIF = ["menunggu", "dikonfirmasi", "selesai", "tidak_hadir"];
/** Waitinglist yang masih menunggu slot. */
const WAITING_AKTIF = ["menunggu", "diproses"];

/**
 * Urutan prioritas (paling jauh progresnya yang dipakai):
 * 0. Sudah diabsen admin di jadwal BP → Hadir BP / Tidak Hadir BP
 * 1. Sudah pilih jadwal konsultasi → Jadwal BP
 * 2. Jadwal penuh, masuk waitinglist → Waiting List BP
 * 3. Sudah bayar (akses aktif) → Join Program
 * 4. Baru isi form → Leads
 */
export function hitungStatusPeserta(p: {
  aksesAktifAt?: string | Date | null;
  jadwalStatus?: string | null;
  waitingStatus?: string | null;
  kehadiran?: string | null;
}): StatusPesertaKey {
  const jadwalBerlaku = !!p.jadwalStatus && JADWAL_AKTIF.includes(p.jadwalStatus);
  if (jadwalBerlaku && p.kehadiran === "hadir") return "hadir";
  if (jadwalBerlaku && p.kehadiran === "tidak_hadir") return "tidak_hadir";
  if (p.jadwalStatus && JADWAL_AKTIF.includes(p.jadwalStatus)) return "jadwal";
  if (p.waitingStatus && WAITING_AKTIF.includes(p.waitingStatus)) return "waiting";
  if (p.aksesAktifAt) return "join";
  return "leads";
}

export const statusPesertaLabel = (k: StatusPesertaKey | null | undefined) =>
  STATUS_PESERTA[k ?? "leads"]?.label ?? STATUS_PESERTA.leads.label;

// ─── Status manual & kategori kustom ─────────────────────────────
// Admin bisa menimpa status otomatis dengan status bawaan lain atau kategori kustom buatan sendiri.
// Status bawaan di atas terkunci (tidak bisa diubah/dihapus); kategori kustom disimpan di DB.

export const WARNA_STATUS: Record<string, { label: string; tone: string }> = {
  slate: { label: "Abu-abu", tone: "bg-slate-100 text-slate-700" },
  biru: { label: "Biru", tone: "bg-sky-50 text-sky-700" },
  hijau: { label: "Hijau", tone: "bg-emerald-50 text-emerald-700" },
  kuning: { label: "Kuning", tone: "bg-amber-50 text-amber-700" },
  merah: { label: "Merah", tone: "bg-rose-50 text-rose-700" },
  ungu: { label: "Ungu", tone: "bg-violet-50 text-violet-700" },
  pink: { label: "Pink", tone: "bg-pink-50 text-pink-700" },
  oranye: { label: "Oranye", tone: "bg-orange-50 text-orange-700" },
};

export type StatusKustom = { id: number; label: string; warna: string; urutan?: number };

/** Warna status: nama preset (WARNA_STATUS) atau warna custom heksadesimal "#rrggbb". */
export const HEX_RE = /^#[0-9a-f]{6}$/i;
export const warnaValid = (w: string) => !!WARNA_STATUS[w] || HEX_RE.test(w);

export type GayaWarna = { tone: string; style?: { backgroundColor: string; color: string } };

/** Kelas/gaya badge untuk sebuah warna. Warna custom: latar transparan tipis + teks warna itu (digelapkan bila terlalu terang). */
export function gayaWarna(warna: string): GayaWarna {
  if (!HEX_RE.test(warna)) return { tone: (WARNA_STATUS[warna] ?? WARNA_STATUS.slate).tone };
  const n = parseInt(warna.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const terang = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const f = terang > 0.6 ? 0.45 : terang > 0.45 ? 0.7 : 1; // gelapkan teks warna terang agar tetap terbaca
  const teks = `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`;
  return { tone: "", style: { backgroundColor: `rgba(${r}, ${g}, ${b}, 0.16)`, color: teks } };
}

/** Status efektif yang ditampilkan: manual (bila diisi & masih valid) atau otomatis. */
export type StatusInfo = GayaWarna & { key: string; label: string; manual: boolean; otomatis: StatusPesertaKey };

export const kunciKustom = (id: number) => `k${id}`;
const isBawaan = (k: string): k is StatusPesertaKey => k in STATUS_PESERTA;

export function infoStatusPeserta(otomatis: StatusPesertaKey, manual: string | null | undefined, kustom: StatusKustom[]): StatusInfo {
  if (manual) {
    if (isBawaan(manual)) return { key: manual, ...STATUS_PESERTA[manual], manual: true, otomatis };
    const k = kustom.find((x) => kunciKustom(x.id) === manual);
    if (k) return { key: manual, label: k.label, ...gayaWarna(k.warna), manual: true, otomatis };
  }
  return { key: otomatis, ...STATUS_PESERTA[otomatis], manual: false, otomatis };
}

/** Nilai status manual yang boleh disimpan: kosong (otomatis), key bawaan, atau k<id> kustom yang ada. */
export function statusManualValid(v: string, kustom: StatusKustom[]) {
  return v === "" || isBawaan(v) || kustom.some((x) => kunciKustom(x.id) === v);
}
