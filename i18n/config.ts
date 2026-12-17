/** Bahasa portal member. Admin tetap Bahasa Indonesia. */
export const LOCALES = ["id", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "id";
/** Cookie pilihan bahasa (dibaca tiap request; disalin dari Affiliate.locale saat login). */
export const LOCALE_COOKIE = "katsm_locale";
export const LOCALE_LABEL: Record<Locale, { short: string; name: string }> = {
  id: { short: "ID", name: "Bahasa Indonesia" },
  en: { short: "EN", name: "English" },
};
export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);
/** Locale Intl untuk format tanggal/angka. en-GB agar urutan "17 Dec 2026" sama dengan versi Indonesia. */
export const intlLocale = (l: string | null | undefined) => (l === "en" ? "en-GB" : "id-ID");
