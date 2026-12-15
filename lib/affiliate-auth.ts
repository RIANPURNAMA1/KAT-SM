import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { isMemberBlocked } from "@/lib/maintenance";
import { AFFILIATE_COOKIE, AFFILIATE_TTL_SEC, signAffiliateSession, verifyAffiliateSession } from "@/lib/affiliate-session";

export async function getCurrentAffiliate() {
  const id = await verifyAffiliateSession((await cookies()).get(AFFILIATE_COOKIE)?.value);
  if (!id) return null;
  // Mode maintenance: member dianggap tidak login (halaman, server action, & file media member ikut terkunci).
  if (await isMemberBlocked()) return null;
  return prisma.affiliate.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, code: true, enagicId: true, status: true, statusReason: true, photoUrl: true },
  });
}

export async function startAffiliateSession(affiliateId: number) {
  (await cookies()).set(AFFILIATE_COOKIE, await signAffiliateSession(affiliateId), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: AFFILIATE_TTL_SEC,
  });
}
