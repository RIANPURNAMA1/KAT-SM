// Edge-safe. Sesi affiliate memakai cookie & kunci TERPISAH dari sesi admin,
// sehingga token affiliate tidak pernah bisa dipakai sebagai sesi admin.
import { SignJWT, jwtVerify } from "jose";

export const AFFILIATE_COOKIE = "katsm_aff_session";
export const AFFILIATE_TTL_SEC = 60 * 60 * 24 * 7; // 7 hari

const key = () => new TextEncoder().encode((process.env.AUTH_SECRET || "dev-insecure-secret-change-me") + ":affiliate");

export async function signAffiliateSession(affiliateId: number, ver: string) {
  return new SignJWT({ sub: String(affiliateId), role: "affiliate", ver })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${AFFILIATE_TTL_SEC}s`)
    .sign(key());
}

export async function verifyAffiliateSession(token: string | undefined): Promise<{ id: number; ver: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (payload.role !== "affiliate") return null;
    const id = Number(payload.sub);
    return Number.isFinite(id) && typeof payload.ver === "string" ? { id, ver: payload.ver } : null;
  } catch {
    return null;
  }
}
