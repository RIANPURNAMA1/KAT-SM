/** Konstanta pembayaran yang aman dipakai di komponen client (tanpa akses database). */

/** Harga aktivasi bawaan; bisa diubah admin lewat Pengaturan (kunci KEY_HARGA). */
export const HARGA_KONSULTASI = 99000;
export const KEY_HARGA = "pembayaran_harga";
export const HARGA_MIN = 1000;
export const HARGA_MAKS = 100_000_000;
export const NAMA_LAYANAN = "Konsultasi Online";

/** Batas bayar aktivasi sejak pendaftaran (jam). Lewat dari ini = form bayar terkunci. */
export const BATAS_BAYAR_JAM = 24;

/**
 * Kode unik transaksi = angka 1–99 (disimpan 2 digit, "01"–"99") yang ditambahkan ke harga,
 * mis. kode "07" → nominal transfer Rp99.007, "55" → Rp99.055.
 * Dipakai untuk mencocokkan transfer ke peserta.
 */
export const KODE_BAYAR_RE = /^(0[1-9]|[1-9]\d)$/;

/** Nominal yang harus ditransfer peserta = harga + kode unik. Tanpa kode valid = harga dasar. */
export function nominalBayar(kode?: string | null, harga: number = HARGA_KONSULTASI) {
  return harga + (kode && KODE_BAYAR_RE.test(kode) ? Number(kode) : 0);
}

export const METODE_BAYAR = ["bank"] as const;
export type MetodeBayar = (typeof METODE_BAYAR)[number];

export const BANK_LIST = [
  "BCA",
  "Mandiri",
  "BNI",
  "BRI",
  "BTN",
  "CIMB Niaga",
  "Permata",
  "Danamon",
  "OCBC",
  "Maybank",
  "Panin",
  "Mega",
  "BTPN / Jenius",
  "Bank Jago",
  "SeaBank",
  "blu by BCA Digital",
  "Allo Bank",
  "Neo Commerce (BNC)",
  "Bank Syariah Indonesia (BSI)",
  "Bank lainnya",
] as const;

export const EWALLET_LIST = [
  "GoPay",
  "OVO",
  "DANA",
  "ShopeePay",
  "LinkAja",
  "i.saku",
  "Sakuku",
  "E-wallet lainnya",
] as const;

/** Semua channel pengirim yang diterima (bank + e-wallet). */
export const BANK_OPTIONS = [...BANK_LIST, ...EWALLET_LIST] as const;

export const STATUS_BAYAR = {
  menunggu: "Menunggu verifikasi",
  dikonfirmasi: "Dikonfirmasi",
  ditolak: "Ditolak",
} as const;

export type StatusBayar = keyof typeof STATUS_BAYAR;

export const BUKTI_PREFIX = "/api/bukti-bayar/";

/** Nama file bukti hanya boleh UUID + ekstensi gambar yang diizinkan. */
export const BUKTI_NAME_RE = /^[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i;
export const BUKTI_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;
export const MAX_BUKTI_SIZE = 5 * 1024 * 1024; // 5 MB

export function formatRupiah(value: number) {
  return `Rp${new Intl.NumberFormat("id-ID").format(value)}`;
}

/** Metode tetap transfer; channel pengirim boleh bank atau e-wallet. */
export function channelOptions(_metode: string): readonly string[] {
  return BANK_OPTIONS;
}

export function buktiUrl(fileName: string) {
  return `${BUKTI_PREFIX}${fileName}`;
}

export function fileNameFromBukti(url: string) {
  if (!url.startsWith(BUKTI_PREFIX)) return "";
  const name = url.slice(BUKTI_PREFIX.length);
  return BUKTI_NAME_RE.test(name) ? name : "";
}

/* ---------------- rekening / tujuan transfer (diatur admin) ---------------- */

export const KEY_REKENING = {
  bankNama: "pembayaran_bank_nama",
  bankNo: "pembayaran_bank_no",
  bankAtasNama: "pembayaran_bank_atas_nama",
} as const;

export type Rekening = {
  bankNama: string;
  bankNo: string;
  bankAtasNama: string;
};

export const REKENING_KOSONG: Rekening = {
  bankNama: "",
  bankNo: "",
  bankAtasNama: "",
};
