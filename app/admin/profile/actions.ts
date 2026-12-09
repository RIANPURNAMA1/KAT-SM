"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth";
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
    await prisma.adminUser.update({ where: { id: admin.id }, data: { passwordHash: await bcrypt.hash(pw, 10) } });
    await audit(admin, "PASSWORD_CHANGED", "auth", admin.id);
    return { ok: true, message: "Password berhasil diubah." };
  } catch (e) { return fail(e); }
}
