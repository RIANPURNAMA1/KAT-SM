import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { normalizeAffiliateCode } from "@/lib/affiliate-code";
import { newId, SESSION_COOKIE_TRACK, VISITOR_COOKIE } from "@/lib/services/tracking";
import { recordEventVisit } from "@/lib/services/event-tracking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID_RE = /^[a-f0-9]{32}$/;

/**
 * Beacon klik link promosi event: dipanggil halaman /tiket/{slug} saat dibuka dengan ?ref=KODE.
 * Visitor ID pseudonim (cookie), tanpa data personal. Selalu 204 agar tidak membocorkan validitas kode.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { slug?: unknown; ref?: unknown; utm?: unknown } | null;
  const slug = typeof body?.slug === "string" ? body.slug.slice(0, 200) : "";
  const ref = typeof body?.ref === "string" ? body.ref.slice(0, 40) : "";
  const utm = typeof body?.utm === "string" ? body.utm.slice(0, 100) : null;

  const cookieVid = req.cookies.get(VISITOR_COOKIE)?.value;
  const visitorId = cookieVid && ID_RE.test(cookieVid) ? cookieVid : newId();
  const res = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const secure = process.env.NODE_ENV === "production";
  res.cookies.set(VISITOR_COOKIE, visitorId, { maxAge: 365 * 86400, sameSite: "lax", path: "/", secure });
  if (!req.cookies.get(SESSION_COOKIE_TRACK)?.value) res.cookies.set(SESSION_COOKIE_TRACK, newId(), { sameSite: "lax", path: "/", secure, httpOnly: true });

  if (!slug || !ref) return res;
  try {
    const [event, affiliate] = await Promise.all([
      prisma.event.findUnique({ where: { slug }, select: { id: true, status: true } }),
      prisma.affiliate.findUnique({ where: { code: normalizeAffiliateCode(ref) }, select: { id: true, status: true } }),
    ]);
    if (event?.status === "PUBLISHED" && affiliate?.status === "APPROVED") {
      await recordEventVisit({
        eventId: event.id,
        affiliateId: affiliate.id,
        visitorId,
        utmSource: utm,
        referer: req.headers.get("x-page-referrer") || null,
        userAgent: req.headers.get("user-agent"),
        ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip"),
      });
    }
  } catch (e) {
    console.error("[event-click] gagal mencatat klik", e);
  }
  return res;
}
