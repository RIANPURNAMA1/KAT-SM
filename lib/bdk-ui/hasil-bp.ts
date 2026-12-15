// Catatan hasil Business Presentation. Aman dipakai di client & server.

export const SUHU_MINAT = {
  // tone = badge di tabel; pilih = kartu belum dipilih; aktif = kartu dipilih (latar muda, teks gelap agar tetap terbaca).
  cold: { label: "Cold", ikon: "❄️", ket: "Baru cari info, belum ada rencana jelas", tone: "bg-cyan-50 text-cyan-800 ring-cyan-200", pilih: "bg-white text-slate-700 ring-slate-200", aktif: "bg-cyan-100 text-cyan-900 ring-2 ring-cyan-400" },
  warm: { label: "Warm", ikon: "🌤️", ket: "Tertarik, masih menimbang", tone: "bg-amber-50 text-amber-800 ring-amber-200", pilih: "bg-white text-slate-700 ring-slate-200", aktif: "bg-amber-100 text-amber-900 ring-2 ring-amber-400" },
  hot: { label: "Hot", ikon: "🔥", ket: "Siap lanjut ke tahap berikutnya", tone: "bg-rose-50 text-rose-800 ring-rose-200", pilih: "bg-white text-slate-700 ring-slate-200", aktif: "bg-rose-100 text-rose-900 ring-2 ring-rose-400" },
} as const;
export type SuhuMinat = keyof typeof SUHU_MINAT;
export const isSuhu = (v: unknown): v is SuhuMinat => typeof v === "string" && v in SUHU_MINAT;

/** Keterangan cepat hasil BP (boleh lebih dari satu). */
export const HASIL_TAGS = [
  "Siap lanjut",
  "Masih pikir-pikir",
  "Diskusi dulu dengan keluarga",
  "Terkendala modal",
  "Belum punya ijazah S1",
  "Minta meeting lanjutan",
  "Hanya cari informasi",
  "Menolak bisnis ini",
];
