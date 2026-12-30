/** Susunan halaman sebuah menu SM-Class. */
export const LAYOUTS = {
  LIST: "Daftar materi",
  CHAPTER: "Daftar bab (buka-tutup)",
  LEVEL: "Pilihan level",
  CATEGORY: "Pilihan kategori",
  EBOOK: "Rak e-book",
  FAQ: "Tanya jawab (ada pencarian, tanpa progres)",
  GUIDE: "Panduan sistem (di luar menu bernomor, tanpa progres)",
} as const;
export type Layout = keyof typeof LAYOUTS;
export const isLayout = (v: string): v is Layout => v in LAYOUTS;

export const KINDS = { VIDEO: "Video", ARTICLE: "Artikel", EBOOK: "E-book (PDF)", LINK: "Tautan" } as const;
export type Kind = keyof typeof KINDS;
export const isKind = (v: string): v is Kind => v in KINDS;
