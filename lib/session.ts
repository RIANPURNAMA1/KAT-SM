// Edge-safe: dipakai middleware & server.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "katsm_session";
export const SESSION_TTL_SEC = 60 * 60 * 12; // 12 jam

const key = () => new TextEncoder().encode(process.env.AUTH_SECRET || "dev-insecure-secret-change-me");

export async function signSession(adminId: number, ver: string) {
  return new SignJWT({ sub: String(adminId), ver })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SEC}s`)
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<{ id: number; ver: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    return Number.isFinite(id) && typeof payload.ver === "string" ? { id, ver: payload.ver } : null;
  } catch {
    return null;
  }
}
