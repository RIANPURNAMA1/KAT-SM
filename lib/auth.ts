import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { SESSION_COOKIE, SESSION_TTL_SEC, signSession, verifySession } from "./session";
import { versiSesi } from "./session-version";
import { ipDariHeader } from "./client-ip";
import { SUPER_ADMIN_ROLE, permKey, type Action, type ModuleKey } from "./permissions";

export interface CurrentAdmin {
  id: number;
  name: string;
  email: string;
  roleName: string;
  isSuper: boolean;
  perms: Set<string>;
}

export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin | null> => {
  const jar = await cookies();
  const sesi = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!sesi) return null;
  const admin = await prisma.adminUser.findUnique({
    where: { id: sesi.id },
    include: { role: { include: { permissions: true } } },
  });
  if (!admin || !admin.isActive || sesi.ver !== versiSesi(admin.passwordHash)) return null;
  const isSuper = admin.role.name === SUPER_ADMIN_ROLE;
  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    roleName: admin.role.name,
    isSuper,
    perms: new Set(admin.role.permissions.map((p) => `${p.module}:${p.action}`)),
  };
});

/** Pasang cookie sesi admin. Dipanggil saat login dan setelah admin mengganti password sendiri (perangkat lain keluar). */
export async function startAdminSession(admin: { id: number; passwordHash: string }) {
  (await cookies()).set(SESSION_COOKIE, await signSession(admin.id, versiSesi(admin.passwordHash)), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_TTL_SEC,
  });
}

export function can(admin: CurrentAdmin | null, m: ModuleKey, a: Action = "view") {
  if (!admin) return false;
  return admin.isSuper || admin.perms.has(permKey(m, a));
}

/** Untuk halaman: redirect jika belum login / tidak punya akses. */
export async function requirePage(m: ModuleKey, a: Action = "view"): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/login");
  if (!can(admin, m, a)) redirect("/admin/forbidden");
  return admin;
}

export class AuthError extends Error {
  name = "AuthError";
}

/** Untuk server action / API: lempar error jika tidak berhak. */
export async function requireAction(m: ModuleKey, a: Action): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) throw new AuthError("Sesi berakhir, silakan login ulang.");
  if (!can(admin, m, a)) throw new AuthError("Anda tidak memiliki izin untuk aksi ini.");
  return admin;
}

export async function clientIp(): Promise<string | null> {
  return ipDariHeader(await headers());
}
