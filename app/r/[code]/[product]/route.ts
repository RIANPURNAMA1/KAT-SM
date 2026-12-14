import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { bdkPublicUrl } from "@/lib/bdk";
import { findEligible, newId, recordVisit, SESSION_COOKIE_TRACK, VISITOR_COOKIE } from "@/lib/services/tracking";

export const dynamic = "force-dynamic";

const ID_RE = /^[a-f0-9]{32}$/;

/**
 * TRACK-001..006: referral link unik affiliate × produk.
 * Mencatat kunjungan (visitor ID pseudonim via cookie, tanpa data personal) lalu mengarahkan ke
 * landing page terbit produk, atau URL pendaftaran eksternal (mis. bisnisdikorea.com/daftar).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string; product: string }> }) {
  const { code, product: productCode } = await params;
  const url = req.nextUrl;
  const { affiliate, product } = await findEligible(decodeURIComponent(code), decodeURIComponent(productCode));

  const cookieVid = req.cookies.get(VISITOR_COOKIE)?.value;
  const cookieSid = req.cookies.get(SESSION_COOKIE_TRACK)?.value;
  const visitorId = cookieVid && ID_RE.test(cookieVid) ? cookieVid : newId();
  const sessionId = cookieSid && ID_RE.test(cookieSid) ? cookieSid : newId();

  if (affiliate && product) {
    try {
      await recordVisit({
        affiliateId: affiliate.id,
        productId: product.id,
        visitorId,
        sessionId,
        landingPage: url.pathname + url.search,
        referer: req.headers.get("referer"),
        utmSource: url.searchParams.get("utm_source"),
        utmMedium: url.searchParams.get("utm_medium"),
        utmCampaign: url.searchParams.get("utm_campaign"),
        userAgent: req.headers.get("user-agent"),
        ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip"),
      });
    } catch (e) {
      console.error("[referral] gagal mencatat kunjungan", e); // jangan blokir redirect
    }
  }

  // Tentukan tujuan
  const ref = affiliate?.code ?? null;
  let dest: URL;
  const lp = product
    ? await prisma.landingPage.findFirst({ where: { productId: product.id, status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, select: { slug: true } })
    : null;
  if (lp) {
    dest = new URL(`/p/${lp.slug}`, url.origin);
    if (ref) dest.searchParams.set("ref", ref);
  } else if (product?.externalUrl || product?.code === "BDK") {
    try {
      // BDK selalu ke beranda bisnisdikorea.com (bukan /daftar). Situs BDK menyimpan ref & vid di
      // cookie, lalu memakainya saat peserta mengisi /daftar dari tombol di beranda.
      dest = product.code === "BDK" ? new URL("/", bdkPublicUrl()) : new URL(product.externalUrl!);
      if (ref) {
        dest.searchParams.set("ref", ref);
        dest.searchParams.set("vid", visitorId);
      }
    } catch {
      dest = new URL("/", url.origin);
    }
  } else {
    dest = new URL("/", url.origin);
  }
  // teruskan UTM ke tujuan
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = url.searchParams.get(k);
    if (v) dest.searchParams.set(k, v);
  }

  const res = NextResponse.redirect(dest, 302);
  const secure = process.env.NODE_ENV === "production";
  res.cookies.set(VISITOR_COOKIE, visitorId, { maxAge: 365 * 86400, sameSite: "lax", path: "/", secure });
  res.cookies.set(SESSION_COOKIE_TRACK, sessionId, { sameSite: "lax", path: "/", secure, httpOnly: true });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
