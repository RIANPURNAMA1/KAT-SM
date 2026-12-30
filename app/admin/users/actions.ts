"use server";

import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { AuthError, requireAction, startAdminSession, type CurrentAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { str, toInt } from "@/lib/utils";
import { ACTIONS, MODULES, SUPER_ADMIN_ROLE } from "@/lib/permissions";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireSuper(actor: CurrentAdmin, what: string) {
  if (!actor.isSuper) throw new AuthError(`Hanya Super Admin yang dapat ${what}.`);
}

async function activeSuperCount(excludeId?: number) {
  return prisma.adminUser.count({ where: { isActive: true, role: { name: SUPER_ADMIN_ROLE }, ...(excludeId ? { id: { not: excludeId } } : {}) } });
}

/** AUTH-004: tambah / ubah akun admin. */
export async function saveAdmin(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const id = toInt(fd.get("id"));
    const actor = await requireAction("user", id ? "update" : "create");
    const name = str(fd.get("name"));
    const email = str(fd.get("email")).toLowerCase();
    const roleId = toInt(fd.get("roleId"));
    const password = String(fd.get("password") ?? "");
    if (!name) throw new Error("Nama wajib diisi.");
    if (!EMAIL_RE.test(email)) throw new Error("Email tidak valid.");
    if (password && password.length < 8) throw new Error("Password minimal 8 karakter.");
    if (!id && !password) throw new Error("Password wajib diisi untuk akun baru.");
    const role = await prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new Error("Role tidak ditemukan.");
    if (role.name === SUPER_ADMIN_ROLE) requireSuper(actor, "memberikan role Super Admin");
    const dup = await prisma.adminUser.findFirst({ where: { email, ...(id ? { id: { not: id } } : {}) } });
    if (dup) throw new Error("Email sudah digunakan admin lain.");

    if (id) {
      const before = await prisma.adminUser.findUniqueOrThrow({ where: { id }, include: { role: true } });
      if (before.role.name === SUPER_ADMIN_ROLE) {
        requireSuper(actor, "mengubah akun Super Admin");
        if (role.name !== SUPER_ADMIN_ROLE && before.isActive && (await activeSuperCount(id)) === 0) {
          throw new Error("Tidak dapat mengubah role Super Admin aktif terakhir.");
        }
      }
      const after = await prisma.adminUser.update({
        where: { id },
        data: { name, email, roleId, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) },
      });
      if (password && id === actor.id) await startAdminSession(after);
      await audit(actor, password ? "ADMIN_UPDATED_WITH_PASSWORD" : "ADMIN_UPDATED", "user", id, before, after);
    } else {
      const created = await prisma.adminUser.create({ data: { name, email, roleId, passwordHash: await bcrypt.hash(password, 10) } });
      await audit(actor, "ADMIN_CREATED", "user", created.id, null, created);
    }
    return { ok: true, message: "Akun admin disimpan." };
  } catch (e) {
    return fail(e);
  }
}

export async function toggleAdmin(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("user", "update");
    const id = toInt(fd.get("id"));
    if (id === actor.id) throw new Error("Anda tidak dapat menonaktifkan akun Anda sendiri.");
    const before = await prisma.adminUser.findUniqueOrThrow({ where: { id }, include: { role: true } });
    if (before.role.name === SUPER_ADMIN_ROLE) {
      requireSuper(actor, "mengubah status Super Admin");
      if (before.isActive && (await activeSuperCount(id)) === 0) throw new Error("Tidak dapat menonaktifkan Super Admin aktif terakhir.");
    }
    const after = await prisma.adminUser.update({ where: { id }, data: { isActive: !before.isActive } });
    await audit(actor, after.isActive ? "ADMIN_ACTIVATED" : "ADMIN_DEACTIVATED", "user", id, { isActive: before.isActive }, { isActive: after.isActive });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** AUTH-006: buat link reset password (berlaku 1 jam, token hanya ditampilkan sekali). */
export async function createResetLink(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("user", "update");
    const id = toInt(fd.get("id"));
    const target = await prisma.adminUser.findUniqueOrThrow({ where: { id }, include: { role: true } });
    if (target.role.name === SUPER_ADMIN_ROLE && target.id !== actor.id) requireSuper(actor, "membuat link reset untuk Super Admin");
    const token = crypto.randomBytes(32).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await prisma.$transaction([
      prisma.passwordResetToken.updateMany({ where: { adminId: id, usedAt: null }, data: { usedAt: new Date() } }),
      prisma.passwordResetToken.create({ data: { adminId: id, tokenHash, expiresAt: new Date(Date.now() + 3600_000) } }),
    ]);
    await audit(actor, "PASSWORD_RESET_LINK_CREATED", "user", id);
    const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100";
    return { ok: true, message: `Link reset (berlaku 1 jam, kirimkan ke ${target.email}): ${base}/reset-password/${token}` };
  } catch (e) {
    return fail(e);
  }
}

// ------------------------------------------------------------------ ROLE & PERMISSION (AUTH-005, RBAC)

export async function saveRole(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const id = toInt(fd.get("id"));
    const actor = await requireAction("user", id ? "update" : "create");
    requireSuper(actor, "mengelola role");
    const name = str(fd.get("name"));
    const description = str(fd.get("description")) || null;
    if (!name) throw new Error("Nama role wajib diisi.");
    if (name === SUPER_ADMIN_ROLE && !id) throw new Error("Nama role sudah dipakai sistem.");
    const dup = await prisma.role.findFirst({ where: { name, ...(id ? { id: { not: id } } : {}) } });
    if (dup) throw new Error("Nama role sudah ada.");
    if (id) {
      const before = await prisma.role.findUniqueOrThrow({ where: { id } });
      if (before.name === SUPER_ADMIN_ROLE) throw new Error("Role Super Admin dikunci.");
      const after = await prisma.role.update({ where: { id }, data: { name, description } });
      await audit(actor, "ROLE_UPDATED", "user", `role:${id}`, before, after);
    } else {
      const r = await prisma.role.create({ data: { name, description } });
      await audit(actor, "ROLE_CREATED", "user", `role:${r.id}`, null, r);
    }
    return { ok: true, message: "Role disimpan." };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteRole(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("user", "delete");
    requireSuper(actor, "menghapus role");
    const id = toInt(fd.get("id"));
    const role = await prisma.role.findUniqueOrThrow({ where: { id }, include: { _count: { select: { admins: true } }, permissions: true } });
    if (role.isSystem) throw new Error("Role bawaan sistem tidak dapat dihapus.");
    if (role._count.admins > 0) throw new Error("Role masih dipakai oleh admin. Pindahkan admin ke role lain terlebih dahulu.");
    await prisma.role.delete({ where: { id } });
    await audit(actor, "ROLE_DELETED", "user", `role:${id}`, role, null);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Simpan matriks permission (checkbox bernama perm:<module>:<action>). */
export async function savePermissions(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("user", "update");
    requireSuper(actor, "mengubah permission role");
    const roleId = toInt(fd.get("roleId"));
    const role = await prisma.role.findUniqueOrThrow({ where: { id: roleId }, include: { permissions: true } });
    if (role.name === SUPER_ADMIN_ROLE) throw new Error("Permission Super Admin dikunci (akses penuh).");
    const valid = new Set(Object.keys(MODULES).flatMap((m) => ACTIONS.map((a) => `${m}:${a}`)));
    const wanted = new Set<string>();
    for (const [k] of fd.entries()) {
      if (k.startsWith("perm:")) {
        const key = k.slice(5);
        if (valid.has(key)) wanted.add(key);
      }
    }
    // Aksi apa pun pada modul mengharuskan izin "view".
    for (const key of [...wanted]) wanted.add(`${key.split(":")[0]}:view`);
    const before = role.permissions.map((p) => `${p.module}:${p.action}`).sort();
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId } }),
      prisma.rolePermission.createMany({
        data: [...wanted].map((k) => { const [module, action] = k.split(":"); return { roleId, module, action }; }),
      }),
    ]);
    await audit(actor, "ROLE_PERMISSIONS_CHANGED", "user", `role:${roleId}`, { permissions: before }, { permissions: [...wanted].sort() });
    return { ok: true, message: `Permission role ${role.name} disimpan (${wanted.size} izin).` };
  } catch (e) {
    return fail(e);
  }
}
