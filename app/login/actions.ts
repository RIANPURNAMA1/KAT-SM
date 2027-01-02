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
import { sendPasswordResetEmail } from "@/lib/mail";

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

const RESET_MENIT = 60;
const MAX_RESET_PER_AKUN = 3; // link per 15 menit
/** Jawaban sama untuk email terdaftar maupun tidak, supaya halaman ini tidak bisa dipakai menebak email member. */
const RESET_TERKIRIM = "Jika email tersebut terdaftar, link untuk mengatur ulang password sudah kami kirim. Cek Kotak Masuk atau folder Spam. Link berlaku 1 jam.";

/**
 * AUTH-006: lupa password untuk akun admin maupun member. Sistem mengirim link reset sekali pakai (berlaku 1 jam) ke email akun.
 * Bila email gagal terkirim (SMTP belum diatur/bermasalah), permintaan diteruskan ke notifikasi admin sebagai cadangan.
 */
export async function requestResetAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!email) return { ok: false, error: "Email wajib diisi." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) return { ok: false, error: "Format email tidak valid." };
  try {
    rateLimit(`lupa-password:${await clientIp()}`, 10, 15 * 60_000);
  } catch (e) {
    return fail(e);
  }
  const admin = await prisma.adminUser.findUnique({ where: { email }, select: { id: true, name: true, isActive: true } });
  // Akun member yang dipakai login: yang terbaru dan sudah punya password; bila tidak ada, yang terbaru.
  const member = admin ? null
    : (await prisma.affiliate.findFirst({ where: { email, passwordHash: { not: null } }, orderBy: { createdAt: "desc" }, select: { id: true, name: true } }))
      ?? (await prisma.affiliate.findFirst({ where: { email }, orderBy: { createdAt: "desc" }, select: { id: true, name: true } }));
  if ((!admin || !admin.isActive) && !member) return { ok: true, message: RESET_TERKIRIM };

  const pemilik = admin ? { adminId: admin.id } : { affiliateId: member!.id };
  const nama = admin ? admin.name : member!.name;
  // Batasi jumlah link per akun supaya kotak masuk member tidak dibanjiri.
  const baru = await prisma.passwordResetToken.count({ where: { ...pemilik, createdAt: { gte: new Date(Date.now() - 15 * 60_000) } } });
  if (baru >= MAX_RESET_PER_AKUN) return { ok: true, message: RESET_TERKIRIM };

  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await prisma.$transaction([
    // Link lama yang belum dipakai langsung tidak berlaku lagi.
    prisma.passwordResetToken.updateMany({ where: { ...pemilik, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.create({ data: { ...pemilik, tokenHash, expiresAt: new Date(Date.now() + RESET_MENIT * 60_000) } }),
  ]);
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100").replace(/\/+$/, "");
  const terkirim = await sendPasswordResetEmail(email, nama, `${base}/reset-password/${token}`, RESET_MENIT);
  if (!terkirim) {
    await prisma.notification.create({
      data: {
        type: "PASSWORD_RESET", title: "Permintaan reset password (email gagal terkirim)",
        message: `${admin ? admin.name : `Member ${nama}`} (${email}) meminta reset password, tetapi email link reset gagal terkirim. Periksa Pengaturan Email, atau atur ulang password secara manual.`.slice(0, 500),
        link: admin ? "/admin/users" : `/admin/affiliates/${member!.id}`,
      },
    });
  }
  return { ok: true, message: RESET_TERKIRIM };
}

export async function resetPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const token = String(fd.get("token") ?? "");
  const pw = String(fd.get("password") ?? "");
  const pw2 = String(fd.get("password2") ?? "");
  if (pw.length < 8) return { ok: false, error: "Password minimal 8 karakter." };
  if (pw !== pw2) return { ok: false, error: "Konfirmasi password tidak sama." };
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const rec = await prisma.passwordResetToken.findUnique({ where: { tokenHash }, include: { admin: true, affiliate: { select: { id: true, name: true } } } });
  if (!rec || rec.usedAt || rec.expiresAt < new Date() || (!rec.admin && !rec.affiliate)) return { ok: false, error: "Link reset tidak valid atau sudah kedaluwarsa. Minta link baru di halaman Lupa Password." };
  const passwordHash = await bcrypt.hash(pw, 10);
  // Tandai terpakai dulu (hanya bila belum terpakai) supaya link yang sama tidak bisa dipakai dua kali bersamaan.
  const klaim = await prisma.passwordResetToken.updateMany({ where: { id: rec.id, usedAt: null }, data: { usedAt: new Date() } });
  if (!klaim.count) return { ok: false, error: "Link reset tidak valid atau sudah kedaluwarsa. Minta link baru di halaman Lupa Password." };
  // Password baru mengubah versi sesi, jadi semua sesi login lama otomatis keluar.
  if (rec.admin) {
    await prisma.adminUser.update({ where: { id: rec.admin.id }, data: { passwordHash } });
    await audit({ id: rec.admin.id, name: rec.admin.name }, "PASSWORD_RESET", "auth", rec.admin.id);
  } else {
    await prisma.affiliate.update({ where: { id: rec.affiliate!.id }, data: { passwordHash } });
    await audit(null, "PASSWORD_RESET", "affiliate", rec.affiliate!.id, undefined, { via: "lupa-password" });
  }
  return { ok: true, message: "Password berhasil diubah. Silakan login dengan password baru." };
}
