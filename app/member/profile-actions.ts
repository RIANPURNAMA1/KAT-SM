"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fail, type ActionState } from "@/lib/action";
import { normalizeWa } from "@/lib/utils";
import { saveUpload } from "@/lib/upload";

async function me() {
  const aff = await getCurrentAffiliate();
  if (!aff) throw new Error("Sesi berakhir, silakan login ulang.");
  return aff;
}
const val = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
const opt = (fd: FormData, k: string, max: number) => val(fd, k, max) || null;

/** Perbarui data diri. Email (id login) & kode affiliate tidak bisa diubah sendiri. */
export async function updateAffiliateProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await me();
    const name = val(fd, "name", 150);
    if (name.length < 2) throw new Error("Nama wajib diisi.");
    const wa = normalizeWa(val(fd, "whatsapp", 25));
    if (wa.length < 10 || wa.length > 15) throw new Error("Nomor WhatsApp tidak valid.");
    const gender = val(fd, "gender", 1);
    const birth = val(fd, "birthDate", 10);
    const emergencyPhone = val(fd, "emergencyPhone", 25);
    if (emergencyPhone) { const e = normalizeWa(emergencyPhone); if (e.length < 8 || e.length > 15) throw new Error("Nomor kontak emergency tidak valid."); }
    await prisma.affiliate.update({
      where: { id: aff.id },
      data: {
        name, whatsapp: wa,
        gender: gender === "L" || gender === "P" ? gender : null,
        birthDate: /^\d{4}-\d{2}-\d{2}$/.test(birth) ? new Date(`${birth}T00:00:00Z`) : null,
        address: opt(fd, "address", 500), city: opt(fd, "city", 100), province: opt(fd, "province", 100),
        addressKorea: opt(fd, "addressKorea", 500),
        emergencyRelation: opt(fd, "emergencyRelation", 30),
        emergencyPhone: emergencyPhone ? normalizeWa(emergencyPhone) : null,
        enagicId: opt(fd, "enagicId", 50), sponsor: opt(fd, "sponsor", 150),
      },
    });
    revalidatePath("/member", "layout");
    return { ok: true, message: "Profil berhasil diperbarui." };
  } catch (e) { return fail(e); }
}

export async function changeAffiliatePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await me();
    const current = String(fd.get("current") ?? "");
    const pw = String(fd.get("password") ?? "");
    const pw2 = String(fd.get("password2") ?? "");
    if (pw.length < 8) throw new Error("Password baru minimal 8 karakter.");
    if (pw !== pw2) throw new Error("Konfirmasi password tidak sama.");
    const row = await prisma.affiliate.findUniqueOrThrow({ where: { id: aff.id }, select: { passwordHash: true } });
    if (!row.passwordHash || !(await bcrypt.compare(current, row.passwordHash))) throw new Error("Password saat ini salah.");
    if (current === pw) throw new Error("Password baru harus berbeda dari yang lama.");
    await prisma.affiliate.update({ where: { id: aff.id }, data: { passwordHash: await bcrypt.hash(pw, 10) } });
    return { ok: true, message: "Password berhasil diubah." };
  } catch (e) { return fail(e); }
}

export async function uploadAffiliatePhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await me();
    const file = fd.get("photo");
    if (!file || typeof file === "string" || file.size === 0) throw new Error("Pilih foto terlebih dahulu.");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Foto harus berformat JPG, PNG, atau WEBP.");
    const url = await saveUpload(file, "avatars");
    await prisma.affiliate.update({ where: { id: aff.id }, data: { photoUrl: url } });
    revalidatePath("/member", "layout");
    return { ok: true, message: "Foto profil diperbarui." };
  } catch (e) { return fail(e); }
}

export async function removeAffiliatePhoto(_: ActionState): Promise<ActionState> {
  try {
    const aff = await me();
    await prisma.affiliate.update({ where: { id: aff.id }, data: { photoUrl: null } });
    revalidatePath("/member", "layout");
    return { ok: true, message: "Foto profil dihapus." };
  } catch (e) { return fail(e); }
}

const JENIS_NOTIF = ["memberLead", "memberEvent", "memberTiketOrder", "memberTiketLunas"] as const;

/**
 * Pengaturan notifikasi WhatsApp pendaftar milik member:
 * `aktif` = saklar utama, `nonaktif` = jenis yang dimatikan (program / event / tiket dipesan / tiket lunas).
 */
export async function simpanNotifPendaftar(input: { aktif: boolean; nonaktif: string[] }): Promise<ActionState> {
  try {
    const aff = await me();
    const nonaktif = JENIS_NOTIF.filter((j) => Array.isArray(input.nonaktif) && input.nonaktif.includes(j));
    await prisma.affiliate.update({
      where: { id: aff.id },
      data: { waNotifPendaftar: input.aktif === true, waNotifNonaktif: nonaktif.length ? nonaktif.join(",") : null },
    });
    revalidatePath("/member/pengaturan");
    return { ok: true, message: "Pengaturan notifikasi disimpan." };
  } catch (e) { return fail(e); }
}
