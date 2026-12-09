/** Template pesan WhatsApp ke peserta. Murni (tanpa database) agar bisa dipakai di client. */

export const MAKS_TEMPLATE_PESERTA = 2000;

export type JenisTemplate = "pendaftaran" | "lunas" | "habis";
type Variabel = "nama" | "harga" | "nominal" | "kode" | "batas" | "link";

export const PEMBUKA_BAWAAN =
  "Selamat anda sudah terdaftar silahkan login disini. Selesaikan pembayaran aktivasi akun terlebih dahulu sebelum masuk ke Ruang Member Bisnis di Korea.";

/** Variabel yang boleh dipakai pada tiap jenis pesan. */
export const VARIABEL_TEMPLATE: Record<JenisTemplate, { kode: string; arti: string }[]> = {
  pendaftaran: [
    { kode: "{nama}", arti: "Nama pendaftar" },
    { kode: "{harga}", arti: "Biaya aktivasi" },
    { kode: "{nominal}", arti: "Nominal transfer + kode unik" },
    { kode: "{kode}", arti: "2 digit kode unik" },
    { kode: "{batas}", arti: "Batas bayar (24 jam)" },
    { kode: "{link}", arti: "Link halaman pembayaran" },
  ],
  lunas: [
    { kode: "{nama}", arti: "Nama peserta" },
    { kode: "{link}", arti: "Link login ruang member" },
  ],
  habis: [
    { kode: "{nama}", arti: "Nama peserta" },
    { kode: "{nominal}", arti: "Nominal aktivasi + kode unik" },
  ],
};

/** Judul + keterangan tiap jenis pesan di halaman admin. */
export const INFO_TEMPLATE: Record<JenisTemplate, { judul: string; kapan: string }> = {
  pendaftaran: { judul: "Pendaftaran baru", kapan: "Dikirim ke peserta begitu selesai mendaftar." },
  lunas: { judul: "Pembayaran dikonfirmasi", kapan: "Dikirim saat pembayaran diverifikasi dan akun menjadi aktif." },
  habis: { judul: "Waktu bayar habis", kapan: "Dikirim sekali bila batas 24 jam lewat tanpa bukti transfer." },
};

/** Template bawaan; `pembuka` mengganti kalimat pembuka pendaftaran (dipakai untuk data lama). */
export function templateBawaan(pembuka: string = PEMBUKA_BAWAAN) {
  return [
    "*Selamat, {nama}!*",
    "",
    pembuka,
    "",
    "Biaya aktivasi: {harga}",
    "Nominal transfer (dengan kode unik): *{nominal}*",
    "Mohon transfer persis sesuai nominal tersebut, 2 digit terakhir adalah kode unik Anda.",
    "Batas bayar: {batas} (24 jam)",
    "",
    "Transfer biaya aktivasi, lalu upload bukti transfer di link berikut (login dulu dengan email & password Anda):",
    "{link}",
  ].join("\n");
}

export function templateLunasBawaan() {
  return [
    "*Selamat, {nama}! Pembayaran Anda sudah diverifikasi.*",
    "",
    "Akun Anda sudah aktif. Silakan login ke Ruang Member Bisnis di Korea dan nikmati seluruh isinya:",
    "{link}",
  ].join("\n");
}

export function templateHabisBawaan() {
  return [
    "*Halo {nama}, aktivasi akun Anda belum dibayar.*",
    "",
    "Batas waktu 24 jam untuk pembayaran sudah habis dan kami belum menerima bukti transfer Anda.",
    "Nominal aktivasi Anda: *{nominal}*",
    "",
    "Segera selesaikan pembayaran agar akun aktif dan Anda bisa menikmati seluruh isi ruang member. Karena form pembayaran sudah tertutup, silakan balas pesan ini atau hubungi admin untuk dibukakan kembali.",
  ].join("\n");
}

export const templateBawaanUntuk = (j: JenisTemplate) =>
  j === "lunas" ? templateLunasBawaan() : j === "habis" ? templateHabisBawaan() : templateBawaan();

export type NilaiTemplate = Partial<Record<Variabel, string | undefined>>;

/**
 * Isi template dengan nilai nyata. Baris yang memuat variabel tanpa nilai (undefined)
 * dibuang; variabel yang tak dikenal dibiarkan apa adanya.
 */
export function isiTemplate(template: string, nilai: NilaiTemplate) {
  const kosong = (Object.keys(nilai) as Variabel[]).filter((k) => nilai[k] === undefined);
  const baris = template.replace(/\r\n/g, "\n").split("\n");
  const dipakai = baris.filter(
    (b) => !kosong.some((k) => new RegExp(`\\{${k}\\}`, "i").test(b)),
  );
  return dipakai
    .join("\n")
    .replace(/\{(nama|harga|nominal|kode|batas|link)\}/gi, (_, k: string) => {
      return nilai[k.toLowerCase() as Variabel] ?? "";
    });
}
