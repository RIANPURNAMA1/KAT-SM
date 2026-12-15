// Status follow up admin untuk peserta yang sudah bayar.
// Aman dipakai di client maupun server (tanpa Prisma).

export type FollowUpStatus =
  | ""
  | "fu_1"
  | "fu_2"
  | "fu_3"
  | "tidak_respon_1"
  | "tidak_respon_2"
  | "tidak_respon_3"
  | "nomor_tidak_aktif"
  | "siap_bp";

export type FollowUpGrup = "belum" | "fu" | "tidak_respon" | "nomor_tidak_aktif" | "siap_bp";

export const FOLLOW_UP: {
  value: FollowUpStatus;
  label: string;
  grup: FollowUpGrup;
  /** Kelas badge. */
  tone: string;
  /** Warna titik kecil di filter. */
  dot: string;
}[] = [
  { value: "", label: "Belum dihubungi", grup: "belum", tone: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400" },
  { value: "fu_1", label: "Follow Up 1", grup: "fu", tone: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  { value: "fu_2", label: "Follow Up 2", grup: "fu", tone: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  { value: "fu_3", label: "Follow Up 3", grup: "fu", tone: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  { value: "tidak_respon_1", label: "Tidak ada respon 1", grup: "tidak_respon", tone: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  { value: "tidak_respon_2", label: "Tidak ada respon 2", grup: "tidak_respon", tone: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  { value: "tidak_respon_3", label: "Tidak ada respon 3", grup: "tidak_respon", tone: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  { value: "nomor_tidak_aktif", label: "Nomor tidak aktif", grup: "nomor_tidak_aktif", tone: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" },
  { value: "siap_bp", label: "Siap ikut BP", grup: "siap_bp", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
];

export const FOLLOW_UP_VALUES = FOLLOW_UP.map((f) => f.value);

export const GRUP_FOLLOW_UP: { key: FollowUpGrup; label: string; dot: string }[] = [
  { key: "belum", label: "Belum dihubungi", dot: "bg-slate-400" },
  { key: "fu", label: "Follow Up", dot: "bg-sky-500" },
  { key: "tidak_respon", label: "Tidak ada respon", dot: "bg-amber-500" },
  { key: "nomor_tidak_aktif", label: "Nomor tidak aktif", dot: "bg-rose-500" },
  { key: "siap_bp", label: "Siap ikut BP", dot: "bg-emerald-500" },
];

export const isFollowUpStatus = (v: unknown): v is FollowUpStatus =>
  typeof v === "string" && (FOLLOW_UP_VALUES as string[]).includes(v);

export const followUpInfo = (v: string | null | undefined) =>
  FOLLOW_UP.find((f) => f.value === (v ?? "")) ?? FOLLOW_UP[0];

/** Nilai status yang termasuk satu grup (untuk filter). */
export const statusDalamGrup = (g: FollowUpGrup) => FOLLOW_UP.filter((f) => f.grup === g).map((f) => f.value);

/**
 * Langkah berikutnya yang disarankan, supaya admin cukup satu klik:
 * Belum dihubungi → FU 1 → FU 2 → FU 3. Tidak respon 1 → 2 → 3.
 */
export function langkahBerikutnya(v: string | null | undefined): FollowUpStatus | null {
  switch (v ?? "") {
    case "":
      return "fu_1";
    case "fu_1":
      return "fu_2";
    case "fu_2":
      return "fu_3";
    case "tidak_respon_1":
      return "tidak_respon_2";
    case "tidak_respon_2":
      return "tidak_respon_3";
    default:
      return null;
  }
}

/** Pesan WhatsApp siap kirim, menyesuaikan tahap follow up. */
export function pesanFollowUp(nama: string, status: string | null | undefined, linkPeserta: string) {
  const panggil = nama.trim().split(/\s+/)[0] || "Kak";
  const grup = followUpInfo(status).grup;
  if (grup === "tidak_respon") {
    return `Halo Kak ${panggil}, kami dari tim Bisnis di Korea ingin menyapa lagi 🙏\n\nPembayaran Kakak sudah kami terima. Langkah berikutnya tinggal pilih jadwal Business Presentation (BP) di sini:\n${linkPeserta}\n\nKalau ada kendala, balas pesan ini saja ya Kak, kami bantu.`;
  }
  if (grup === "siap_bp") {
    return `Halo Kak ${panggil}, terima kasih sudah konfirmasi siap ikut Business Presentation 🙌\n\nJangan lupa cek jadwal BP Kakak di sini:\n${linkPeserta}\n\nSampai jumpa di sesi BP ya Kak!`;
  }
  return `Halo Kak ${panggil}, selamat bergabung di program Bisnis di Korea! 🎉\n\nPembayaran Kakak sudah kami terima. Langkah berikutnya, silakan tonton video materi lalu pilih jadwal Business Presentation (BP) di halaman peserta:\n${linkPeserta}\n\nAda yang bisa kami bantu, Kak?`;
}

/** Link wa.me dengan nomor dinormalisasi ke format 62. */
export function waMeLink(nomor: string, pesan?: string) {
  let d = nomor.replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  else if (d.startsWith("620")) d = "62" + d.slice(3); // "+62 0812..." → 62812...
  return `https://wa.me/${d}${pesan ? `?text=${encodeURIComponent(pesan)}` : ""}`;
}
