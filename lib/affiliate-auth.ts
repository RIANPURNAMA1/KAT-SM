import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { versiSesi } from "@/lib/session-version";
import { isMemberBlocked } from "@/lib/maintenance";
import { AFFILIATE_COOKIE, AFFILIATE_TTL_SEC, signAffiliateSession, verifyAffiliateSession } from "@/lib/affiliate-session";
import { LOCALE_COOKIE, isLocale } from "@/i18n/config";

export async function getCurrentAffiliate() {
  const sesi = await verifyAffiliateSession((await cookies()).get(AFFILIATE_COOKIE)?.value);
  if (!sesi) return null;
  // Mode maintenance: member dianggap tidak login (halaman, server action, & file media member ikut terkunci).
  if (await isMemberBlocked()) return null;
  const row = await prisma.affiliate.findUnique({
    where: { id: sesi.id },
    select: { id: true, name: true, email: true, code: true, enagicId: true, status: true, statusReason: true, photoUrl: true, passwordHash: true },
  });
  if (!row) return null;
  const { passwordHash, ...aff } = row;
  return sesi.ver === versiSesi(passwordHash) ? aff : null;
}

export async function startAffiliateSession(affiliateId: number) {
  const jar = await cookies();
  const aff = await prisma.affiliate.findUniqueOrThrow({ where: { id: affiliateId }, select: { locale: true, passwordHash: true } });
  jar.set(AFFILIATE_COOKIE, await signAffiliateSession(affiliateId, versiSesi(aff.passwordHash)), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: AFFILIATE_TTL_SEC,
  });
  // Bahasa portal mengikuti pilihan yang tersimpan di akun (berlaku juga di perangkat lain).
  if (isLocale(aff.locale)) setLocaleCookie(jar, aff.locale);
}

type Jar = Awaited<ReturnType<typeof cookies>>;
export function setLocaleCookie(jar: Jar, locale: string) {
  jar.set(LOCALE_COOKIE, locale, { httpOnly: false, sameSite: "lax", path: "/", maxAge: 365 * 24 * 3600 });
}
