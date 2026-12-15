import crypto from "node:crypto";
import { prisma } from "../db";
import { normalizeAffiliateCode } from "../affiliate-code";

export const VISITOR_COOKIE = "katsm_vid";
export const SESSION_COOKIE_TRACK = "katsm_sid";
export const ATTRIBUTION_RULE = "FIRST_ELIGIBLE_TOUCH";
/** Atribusi ke affiliate pemilik link yang dipakai saat mengisi form daftar (dipakai integrasi BDK). */
export const REGISTRATION_LINK_RULE = "REGISTRATION_LINK";
export type AttributionMode = "FIRST_TOUCH" | "REGISTRATION_LINK";

const DEDUP_WINDOW_MS = 30 * 60_000; // klik ulang visitor yg sama < 30 menit tidak dihitung
const IP_BURST_LIMIT = 30;           // > 30 klik / 10 menit dari IP yg sama dianggap tidak wajar
const IP_BURST_WINDOW_MS = 10 * 60_000;

export function newId() {
  return crypto.randomUUID().replace(/-/g, "");
}

export function hashIp(ip: string | null) {
  if (!ip) return null;
  return crypto.createHash("sha256").update(ip + (process.env.AUTH_SECRET || "")).digest("hex").slice(0, 32);
}

export function deviceCategory(ua: string | null): string | null {
  if (!ua) return null;
  const u = ua.toLowerCase();
  if (/bot|crawler|spider|preview|facebookexternalhit|whatsapp/.test(u)) return "bot";
  if (/ipad|tablet/.test(u)) return "tablet";
  if (/mobi|android|iphone/.test(u)) return "mobile";
  return "desktop";
}

export function referralLink(affiliateCode: string, productCode: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100";
  return `${base}/r/${encodeURIComponent(affiliateCode)}/${encodeURIComponent(productCode.toLowerCase())}`;
}

/** Affiliate & produk yang valid (eligible) untuk sebuah referral code. */
export async function findEligible(affiliateCode: string, productCode: string) {
  const [affiliate, product] = await Promise.all([
    prisma.affiliate.findUnique({ where: { code: normalizeAffiliateCode(affiliateCode) } }),
    prisma.product.findUnique({ where: { code: productCode.toUpperCase() } }),
  ]);
  if (!product || product.status !== "ACTIVE") return { affiliate: null, product: null };
  if (!affiliate || affiliate.status !== "APPROVED") return { affiliate: null, product };
  // Member yang membagikan link program yang belum ia "join" tetap dihitung: program diambil otomatis
  // (sama seperti saat member membuka halaman program). Tanpa ini klik & pendaftar dari link itu hilang.
  if (product.comingSoon) {
    const link = await prisma.affiliateProduct.findUnique({ where: { affiliateId_productId: { affiliateId: affiliate.id, productId: product.id } } });
    return { affiliate: link ? affiliate : null, product };
  }
  await prisma.affiliateProduct.upsert({
    where: { affiliateId_productId: { affiliateId: affiliate.id, productId: product.id } },
    update: {},
    create: { affiliateId: affiliate.id, productId: product.id },
  });
  return { affiliate, product };
}

export interface VisitInput {
  affiliateId: number;
  productId: number;
  visitorId: string;
  sessionId: string;
  landingPage?: string | null;
  referer?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  userAgent?: string | null;
  ip?: string | null;
}

/** TRACK-002..006, 010: catat kunjungan; tandai klik ganda / tidak wajar sebagai tidak dihitung. */
export async function recordVisit(v: VisitInput) {
  const device = deviceCategory(v.userAgent ?? null);
  const ipHash = hashIp(v.ip ?? null);
  const now = Date.now();
  let isCounted = device !== "bot";
  if (isCounted) {
    const recent = await prisma.referralVisit.findFirst({
      where: {
        visitorId: v.visitorId, affiliateId: v.affiliateId, productId: v.productId,
        createdAt: { gte: new Date(now - DEDUP_WINDOW_MS) },
      },
      select: { id: true },
    });
    if (recent) isCounted = false;
  }
  if (isCounted && ipHash) {
    const burst = await prisma.referralVisit.count({
      where: { ipHash, createdAt: { gte: new Date(now - IP_BURST_WINDOW_MS) } },
    });
    if (burst >= IP_BURST_LIMIT) isCounted = false;
  }
  return prisma.referralVisit.create({
    data: {
      affiliateId: v.affiliateId,
      productId: v.productId,
      visitorId: v.visitorId,
      sessionId: v.sessionId,
      landingPage: v.landingPage?.slice(0, 500) ?? null,
      referer: v.referer?.slice(0, 500) ?? null,
      utmSource: v.utmSource?.slice(0, 100) ?? null,
      utmMedium: v.utmMedium?.slice(0, 100) ?? null,
      utmCampaign: v.utmCampaign?.slice(0, 150) ?? null,
      deviceCategory: device,
      ipHash,
      isCounted,
    },
  });
}

/**
 * Atribusi "first eligible affiliate touch": kunjungan PERTAMA visitor untuk produk tsb
 * dari affiliate yang masih APPROVED. Jika visitor tidak punya jejak, gunakan referral code fallback.
 */
export async function resolveAttribution(productId: number, visitorId: string | null, fallbackCode?: string | null, mode: AttributionMode = "FIRST_TOUCH") {
  // Mode link pendaftaran: kode ref di form daftar menang atas klik pertama visitor.
  if (mode === "REGISTRATION_LINK" && fallbackCode) {
    const aff = await prisma.affiliate.findUnique({ where: { code: normalizeAffiliateCode(fallbackCode) } });
    if (aff && aff.status === "APPROVED") {
      const assigned = await prisma.affiliateProduct.findUnique({ where: { affiliateId_productId: { affiliateId: aff.id, productId } } });
      if (assigned) {
        const visit = visitorId
          ? await prisma.referralVisit.findFirst({ where: { visitorId, productId, affiliateId: aff.id }, orderBy: { createdAt: "desc" }, select: { id: true } })
          : null;
        return { affiliateId: aff.id, visitId: visit?.id ?? null, code: aff.code, rule: REGISTRATION_LINK_RULE };
      }
    }
  }
  if (visitorId) {
    const first = await prisma.referralVisit.findFirst({
      where: { visitorId, productId, affiliate: { status: "APPROVED" } },
      orderBy: { createdAt: "asc" },
      include: { affiliate: true },
    });
    if (first) return { affiliateId: first.affiliateId, visitId: first.id, code: first.affiliate.code, rule: ATTRIBUTION_RULE };
  }
  if (fallbackCode) {
    const aff = await prisma.affiliate.findUnique({ where: { code: normalizeAffiliateCode(fallbackCode) } });
    if (aff && aff.status === "APPROVED") {
      const assigned = await prisma.affiliateProduct.findUnique({ where: { affiliateId_productId: { affiliateId: aff.id, productId } } });
      if (assigned) return { affiliateId: aff.id, visitId: null, code: aff.code, rule: ATTRIBUTION_RULE };
    }
  }
  return null;
}
