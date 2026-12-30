"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate, startAffiliateSession } from "@/lib/affiliate-auth";
import { fail, type ActionState } from "@/lib/action";
import { normalizeWa } from "@/lib/utils";
import { saveUpload } from "@/lib/upload";
import { getTranslations } from "next-intl/server";

async function me() {
  const aff = await getCurrentAffiliate();
  if (!aff) throw new Error((await getTranslations("common"))("sessionExpired"));
  return aff;
}
const val = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
const opt = (fd: FormData, k: string, max: number) => val(fd, k, max) || null;

/** Perbarui data diri. Email (id login) & kode affiliate tidak bisa diubah sendiri. */
export async function updateAffiliateProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await me();
    const t = await getTranslations("profile.messages");
    const name = val(fd, "name", 150);
    if (name.length < 2) throw new Error(t("nameRequired"));
    const wa = normalizeWa(val(fd, "whatsapp", 25));
    if (wa.length < 10 || wa.length > 15) throw new Error(t("whatsappInvalid"));
    const gender = val(fd, "gender", 1);
    const birth = val(fd, "birthDate", 10);
    const emergencyPhone = val(fd, "emergencyPhone", 25);
    if (emergencyPhone) { const e = normalizeWa(emergencyPhone); if (e.length < 8 || e.length > 15) throw new Error(t("emergencyInvalid")); }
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
    return { ok: true, message: t("profileSaved") };
  } catch (e) { return fail(e); }
}

export async function changeAffiliatePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await me();
    const t = await getTranslations("profile.messages");
    const current = String(fd.get("current") ?? "");
    const pw = String(fd.get("password") ?? "");
    const pw2 = String(fd.get("password2") ?? "");
    if (pw.length < 8) throw new Error(t("passwordTooShort"));
    if (pw !== pw2) throw new Error(t("passwordMismatch"));
    const row = await prisma.affiliate.findUniqueOrThrow({ where: { id: aff.id }, select: { passwordHash: true } });
    if (!row.passwordHash || !(await bcrypt.compare(current, row.passwordHash))) throw new Error(t("passwordWrong"));
    if (current === pw) throw new Error(t("passwordSame"));
    await prisma.affiliate.update({ where: { id: aff.id }, data: { passwordHash: await bcrypt.hash(pw, 10) } });
    await startAffiliateSession(aff.id); // perangkat ini tetap masuk, perangkat lain keluar
    return { ok: true, message: t("passwordChanged") };
  } catch (e) { return fail(e); }
}

export async function uploadAffiliatePhoto(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await me();
    const t = await getTranslations("profile.messages");
    const file = fd.get("photo");
    if (!file || typeof file === "string" || file.size === 0) throw new Error(t("photoRequired"));
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error(t("photoFormat"));
    // Pesan dari saveUpload (lib bersama, berbahasa Indonesia) diterjemahkan untuk kasus yang dikenal.
    const url = await saveUpload(file, "avatars").catch((e: unknown) => {
      const m = e instanceof Error ? e.message : "";
      if (m.startsWith("Ukuran file maksimal")) throw new Error(t("photoTooLarge"));
      if (m.startsWith("Format file tidak didukung")) throw new Error(t("photoFormat"));
      throw e;
    });
    await prisma.affiliate.update({ where: { id: aff.id }, data: { photoUrl: url } });
    revalidatePath("/member", "layout");
    return { ok: true, message: (await getTranslations("profile.messages"))("photoUpdated") };
  } catch (e) { return fail(e); }
}

export async function removeAffiliatePhoto(_: ActionState): Promise<ActionState> {
  try {
    const aff = await me();
    await prisma.affiliate.update({ where: { id: aff.id }, data: { photoUrl: null } });
    revalidatePath("/member", "layout");
    return { ok: true, message: (await getTranslations("profile.messages"))("photoRemoved") };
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
