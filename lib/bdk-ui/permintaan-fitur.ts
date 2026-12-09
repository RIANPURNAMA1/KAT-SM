/** Konstanta permintaan perbaikan fitur. Murni (client-safe). */

export const JENIS_PERMINTAAN = ["bug", "perbaikan", "fitur_baru"] as const;
export const PRIORITAS_PERMINTAAN = ["rendah", "sedang", "tinggi"] as const;
export const STATUS_PERMINTAAN = ["baru", "diproses", "selesai", "ditolak"] as const;

export type JenisPermintaan = (typeof JENIS_PERMINTAAN)[number];
export type PrioritasPermintaan = (typeof PRIORITAS_PERMINTAAN)[number];
export type StatusPermintaan = (typeof STATUS_PERMINTAAN)[number];

export const LABEL_JENIS: Record<JenisPermintaan, string> = {
  bug: "Bug / error",
  perbaikan: "Perbaikan",
  fitur_baru: "Fitur baru",
};
export const LABEL_PRIORITAS: Record<PrioritasPermintaan, string> = {
  rendah: "Rendah",
  sedang: "Sedang",
  tinggi: "Tinggi",
};
export const LABEL_STATUS: Record<StatusPermintaan, string> = {
  baru: "Baru",
  diproses: "Diproses",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

export const MAKS_JUDUL = 160;
// Deskripsi berupa dokumen editor (JSON blok), tanpa batas jumlah karakter.
// Batas di bawah hanya pengaman ukuran request (lampiran diunggah terpisah).
export const MAKS_UKURAN_DESKRIPSI = 4_000_000;

export const LAMPIRAN_PREFIX = "/api/admin/permintaan-fitur/lampiran/";
export const MAKS_LAMPIRAN = 20 * 1024 * 1024; // 20 MB per file
export const EKSTENSI_GAMBAR = ["jpg", "jpeg", "png", "webp", "gif"];
export const EKSTENSI_LAMPIRAN = [
  ...EKSTENSI_GAMBAR,
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "csv", "txt", "zip", "mp4", "webm", "mov",
];

type Blok = { type?: string; props?: { url?: string }; content?: unknown; children?: unknown };

function jelajah(node: unknown, teks: string[], lampiran: { n: number }) {
  if (Array.isArray(node)) return node.forEach((n) => jelajah(n, teks, lampiran));
  if (!node || typeof node !== "object") return;
  const b = node as Blok & { text?: string };
  if (typeof b.text === "string") teks.push(b.text);
  if (b.props?.url) lampiran.n++;
  jelajah(b.content, teks, lampiran);
  jelajah(b.children, teks, lampiran);
}

/** Teks polos + jumlah lampiran dari deskripsi (JSON blok, atau teks biasa untuk data lama). */
export function ringkasDeskripsi(raw: string): { teks: string; lampiran: number } {
  try {
    const data = JSON.parse(raw);
    if (Array.isArray(data)) {
      const teks: string[] = [];
      const lampiran = { n: 0 };
      jelajah(data, teks, lampiran);
      return { teks: teks.join(" ").replace(/\s+/g, " ").trim(), lampiran: lampiran.n };
    }
  } catch {
    /* teks biasa */
  }
  return { teks: raw.trim(), lampiran: 0 };
}
export const MAKS_CATATAN = 2000;
