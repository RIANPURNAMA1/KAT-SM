export const LANDING_TEMPLATE_LABEL: Record<string, string> = {
  BDK: "Landing page BDK",
  AJS: "Landing page AJS",
  SEMINAR: "Landing page seminar",
  WEBINAR: "Landing page webinar",
};
export const LANDING_STATUS_LABEL: Record<string, string> = { DRAFT: "Draft", PUBLISHED: "Dipublikasikan", INACTIVE: "Nonaktif" };

/** Struktur konten halaman (disimpan di kolom JSON `content`). */
export interface LandingContent {
  headline: string;
  subheadline: string;
  description: string;
  bannerUrl: string | null;
  images: string[];
  benefits: string[];
  priceText: string;
  schedule: string;
  ctaText: string;
  showEmail: boolean;
  showCity: boolean;
}

export const DEFAULT_CONTENT: LandingContent = {
  headline: "",
  subheadline: "",
  description: "",
  bannerUrl: null,
  images: [],
  benefits: [],
  priceText: "",
  schedule: "",
  ctaText: "Daftar Sekarang",
  showEmail: true,
  showCity: true,
};

export function parseContent(raw: unknown): LandingContent {
  const c = (raw && typeof raw === "object" ? raw : {}) as Partial<LandingContent>;
  return {
    ...DEFAULT_CONTENT,
    ...c,
    images: Array.isArray(c.images) ? c.images.filter((x) => typeof x === "string") : [],
    benefits: Array.isArray(c.benefits) ? c.benefits.filter((x) => typeof x === "string") : [],
  };
}

export const isEventTemplate = (t: string) => t === "SEMINAR" || t === "WEBINAR";
