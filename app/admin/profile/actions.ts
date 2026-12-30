"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAdmin, startAdminSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { str } from "@/lib/utils";

async function me() {
  const admin = await getCurrentAdmin();
  if (!admin) throw new Error("Sesi berakhir, silakan login ulang.");
  return admin;
}

export async function updateProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await me();
    const name = str(fd.get("name"));
    if (!name) throw new Error("Nama wajib diisi.");
    await prisma.adminUser.update({ where: { id: admin.id }, data: { name } });
    await audit(admin, "PROFILE_UPDATED", "user", admin.id, { name: admin.name }, { name });
    return { ok: true, message: "Profil diperbarui." };
  } catch (e) { return fail(e); }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Ubah email akses (login). Wajib konfirmasi password saat ini; sesi tetap aktif karena berbasis ID akun. */
export async function changeEmail(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await me();
    const email = str(fd.get("email")).toLowerCase();
    const current = String(fd.get("current") ?? "");
    if (!EMAIL_RE.test(email) || email.length > 191) throw new Error("Email tidak valid.");
    if (email === admin.email.toLowerCase()) throw new Error("Email baru sama dengan email saat ini.");
    const user = await prisma.adminUser.findUniqueOrThrow({ where: { id: admin.id } });
    if (!(await bcrypt.compare(current, user.passwordHash))) throw new Error("Password saat ini salah.");
    const [dup, aff] = await Promise.all([
      prisma.adminUser.findFirst({ where: { email, id: { not: admin.id } } }),
      // Login terpadu mencocokkan email ke admin lalu affiliate; hindari email ganda lintas akun.
      prisma.affiliate.findFirst({ where: { email } }),
    ]);
    if (dup) throw new Error("Email sudah digunakan admin lain.");
    if (aff) throw new Error("Email sudah terdaftar sebagai akun member.");
    await prisma.adminUser.update({ where: { id: admin.id }, data: { email } });
    await audit(admin, "EMAIL_CHANGED", "auth", admin.id, { email: admin.email }, { email });
    revalidatePath("/admin/profile");
    return { ok: true, message: "Email akses diubah. Gunakan email baru saat login berikutnya." };
  } catch (e) { return fail(e); }
}

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await me();
    const current = String(fd.get("current") ?? "");
    const pw = String(fd.get("password") ?? "");
    const pw2 = String(fd.get("password2") ?? "");
    if (pw.length < 8) throw new Error("Password baru minimal 8 karakter.");
    if (pw !== pw2) throw new Error("Konfirmasi password tidak sama.");
    const user = await prisma.adminUser.findUniqueOrThrow({ where: { id: admin.id } });
    if (!(await bcrypt.compare(current, user.passwordHash))) throw new Error("Password saat ini salah.");
    await startAdminSession(await prisma.adminUser.update({ where: { id: admin.id }, data: { passwordHash: await bcrypt.hash(pw, 10) } }));
    await audit(admin, "PASSWORD_CHANGED", "auth", admin.id);
    return { ok: true, message: "Password berhasil diubah. Perangkat lain otomatis keluar." };
  } catch (e) { return fail(e); }
}
