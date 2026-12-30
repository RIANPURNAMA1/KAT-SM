"use server";

import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/db";
import { startAdminSession } from "@/lib/auth";
import { ipDariHeader } from "@/lib/client-ip";
import { startAffiliateSession } from "@/lib/affiliate-auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getTranslations } from "next-intl/server";

const MAX_FAIL_PER_EMAIL = 5; // dalam 15 menit
const MAX_FAIL_PER_IP = 20; // dalam 15 menit
const WINDOW_MS = 15 * 60_000;
const DUMMY_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8.Tm7Z2t0Ue0u6q3D3wGQ3J8b5x6aK";

/** Login terpadu: email dicocokkan ke akun admin, lalu ke akun affiliate. AUTH-001/002/007/008 */
export async function loginAction(_: unknown, fd: FormData): Promise<{ ok: boolean; error?: string; redirect?: string }> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const h = await headers();
  const ip = ipDariHeader(h);
  const ua = h.get("user-agent")?.slice(0, 255) ?? null;
  const t = await getTranslations("auth.login.errors");
  if (!email || !password) return { ok: false, error: t("required") };

  const since = new Date(Date.now() - WINDOW_MS);
  const [failEmail, failIp] = await Promise.all([
    prisma.loginLog.count({ where: { email, success: false, createdAt: { gte: since } } }),
    ip ? prisma.loginLog.count({ where: { ip, success: false, createdAt: { gte: since } } }) : 0,
  ]);
  if (failEmail >= MAX_FAIL_PER_EMAIL || failIp >= MAX_FAIL_PER_IP) {
    await prisma.loginLog.create({ data: { email, success: false, reason: "RATE_LIMITED", ip, userAgent: ua } });
    return { ok: false, error: t("rateLimited") };
  }

  const [admin, aff] = await Promise.all([
    prisma.adminUser.findUnique({ where: { email } }),
    // Bila email pernah mendaftar lebih dari sekali, pakai akun terbaru yang punya password.
    prisma.affiliate.findFirst({ where: { email, passwordHash: { not: null } }, orderBy: { createdAt: "desc" } }),
  ]);
  // Selalu jalankan kedua bcrypt agar waktu respons tidak membocorkan jenis/keberadaan akun.
  const [adminOk, affOk] = await Promise.all([
    bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH),
    bcrypt.compare(password, aff?.passwordHash ?? DUMMY_HASH),
  ]);
  const adminValid = Boolean(admin && adminOk && admin.isActive);
  const affValid = Boolean(aff && affOk);
  const next = String(fd.get("next") ?? "");
  // Bila kedua akun cocok, ikuti tujuan: /affiliate -> affiliate, selain itu admin.
  const useAffiliate = affValid && (!adminValid || next.startsWith("/member"));

  if (useAffiliate && aff) {
    await prisma.loginLog.create({ data: { email, success: true, reason: "AFF_LOGIN", ip, userAgent: ua } });
    await startAffiliateSession(aff.id);
    return { ok: true, redirect: "/member" };
  }

  if (!admin || !adminValid) {
    await prisma.loginLog.create({
      data: {
        email, adminId: admin?.id ?? null, success: false, ip, userAgent: ua,
        reason: !admin ? (aff ? "AFF_BAD_PASSWORD" : "UNKNOWN_EMAIL") : !admin.isActive ? "INACTIVE" : "BAD_PASSWORD",
      },
    });
    return { ok: false, error: t("invalid") };
  }

  await prisma.$transaction([
    prisma.loginLog.create({ data: { email, adminId: admin.id, success: true, ip, userAgent: ua } }),
    prisma.adminUser.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } }),
  ]);
  await audit({ id: admin.id, name: admin.name }, "LOGIN", "auth", admin.id);

  await startAdminSession(admin);
  // Penanda singkat agar dashboard menampilkan popup sambutan sekali setelah login (dihapus klien).
  (await cookies()).set("katsm_welcome", "1", { httpOnly: false, sameSite: "lax", path: "/", maxAge: 120 });
  return { ok: true, redirect: next.startsWith("/admin") ? next : "/admin" };
}

/**
 * AUTH-006: permintaan reset untuk akun admin maupun member; admin yang menindaklanjuti (link reset di
 * Admin & Role, atau atur password di detail member). Email tak terdaftar dijawab jelas, jadi percobaannya dibatasi per IP.
 */
export async function requestResetAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!email) return { ok: false, error: "Email wajib diisi." };
  try {
    rateLimit(`lupa-password:${await clientIp()}`, 10, 15 * 60_000);
  } catch (e) {
    return fail(e);
  }
  const admin = await prisma.adminUser.findUnique({ where: { email }, select: { name: true } });
  const member = admin ? null : await prisma.affiliate.findFirst({ where: { email }, orderBy: { createdAt: "desc" }, select: { id: true, name: true } });
  if (!admin && !member) return { ok: false, error: "Email tidak terdaftar. Periksa kembali penulisannya." };
  await prisma.notification.create({
    data: {
      type: "PASSWORD_RESET", title: "Permintaan reset password",
      message: `${admin ? admin.name : `Member ${member!.name}`} (${email}) meminta reset password.`.slice(0, 500),
      link: admin ? "/admin/users" : `/admin/affiliates/${member!.id}`,
    },
  });
  return { ok: true, message: "Permintaan terkirim. Admin akan menghubungi Anda untuk mengatur ulang password." };
}

export async function resetPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const token = String(fd.get("token") ?? "");
  const pw = String(fd.get("password") ?? "");
  const pw2 = String(fd.get("password2") ?? "");
  if (pw.length < 8) return { ok: false, error: "Password minimal 8 karakter." };
  if (pw !== pw2) return { ok: false, error: "Konfirmasi password tidak sama." };
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const rec = await prisma.passwordResetToken.findUnique({ where: { tokenHash }, include: { admin: true } });
  if (!rec || rec.usedAt || rec.expiresAt < new Date()) return { ok: false, error: "Link reset tidak valid atau sudah kedaluwarsa." };
  await prisma.$transaction([
    prisma.adminUser.update({ where: { id: rec.adminId }, data: { passwordHash: await bcrypt.hash(pw, 10) } }),
    prisma.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
  ]);
  await audit({ id: rec.admin.id, name: rec.admin.name }, "PASSWORD_RESET", "auth", rec.adminId);
  return { ok: true, message: "Password berhasil diubah. Silakan login." };
}
