"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { startAffiliateSession } from "@/lib/affiliate-auth";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { sendAffiliateEmail } from "@/lib/mail";
import { notifyAdminNewAffiliate, sendAffiliateWa } from "@/lib/wa-notif";
import { normalizeWa, optStr, str } from "@/lib/utils";

export type RegisterState = { ok?: boolean; error?: string; errors?: Record<string, string>; name?: string } | null;

/** AFF-003: pendaftaran affiliate publik → status PENDING, akun dibuat sendiri & langsung login (tanpa redirect: klien menampilkan popup berhasil). */
export async function registerAffiliate(_: RegisterState, fd: FormData): Promise<RegisterState> {
  let affiliateId: number | undefined;
  let regName = "";
  try {
    if (str(fd.get("website"))) return { ok: true, name: "" }; // honeypot anti-bot
    const name = str(fd.get("name"));
    const overseas = fd.get("overseas") === "on";
    // Luar negeri: nomor sudah memakai kode negara (mis. +82...), jangan diubah ke awalan 62.
    const intlWa = (v: string) => { let d = v.replace(/\D/g, ""); if (d.startsWith("00")) d = d.slice(2); return d; };
    const whatsapp = overseas ? intlWa(str(fd.get("whatsapp"))) : normalizeWa(str(fd.get("whatsapp")));
    const email = str(fd.get("email")).toLowerCase();
    const province = str(fd.get("province")).slice(0, 100);
    const city = str(fd.get("city")).slice(0, 100);
    const country = overseas ? str(fd.get("country")).slice(0, 100) : "Indonesia";
    // Dalam negeri: alamat ringkas dari wilayah. Luar negeri: alamat di Indonesia diisi manual.
    const address = overseas ? str(fd.get("address")) : `${city}, ${province}`;
    const gender = str(fd.get("gender"));
    const birthRaw = str(fd.get("birthDate"));
    const addressKorea = overseas && /korea/i.test(country) ? `${city}, ${province}, ${country}` : null; // kompatibel dengan tampilan lama
    const emergencyRelation = str(fd.get("emergencyRelation"));
    const emergencyPhone = normalizeWa(str(fd.get("emergencyPhone")));
    const password = String(fd.get("password") ?? "");

    // Kumpulkan semua kesalahan per kolom agar hanya kolom yang salah yang ditandai.
    const errors: Record<string, string> = {};
    if (name.length < 3) errors.name = "Nama minimal 3 karakter.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Email tidak valid.";
    if (whatsapp.length < 10 || whatsapp.length > 15) errors.whatsapp = "Nomor WhatsApp tidak valid.";
    if (gender !== "L" && gender !== "P") errors.gender = "Pilih jenis kelamin.";
    const birthDate = /^\d{4}-\d{2}-\d{2}$/.test(birthRaw) ? new Date(`${birthRaw}T00:00:00Z`) : null;
    if (!birthDate || Number.isNaN(birthDate.getTime()) || birthDate > new Date() || birthDate.getUTCFullYear() < 1900) errors.birthDate = "Tanggal lahir tidak valid.";
    if (overseas && country.length < 2) errors.country = "Negara wajib diisi.";
    if (!province) errors.province = overseas ? "Provinsi/State wajib diisi." : "Pilih provinsi.";
    if (!city) errors.city = overseas ? "Kota wajib diisi." : "Pilih kabupaten / kota.";
    if (overseas && address.length < 5) errors.address = "Alamat di Indonesia wajib diisi.";
    if (!["Suami", "Istri", "Kerabat"].includes(emergencyRelation)) errors.emergencyRelation = "Pilih hubungan (Suami/Istri/Kerabat).";
    if (emergencyPhone.length < 10 || emergencyPhone.length > 15) errors.emergencyPhone = "Nomor kontak emergency tidak valid.";
    if (password.length < 8) errors.password = "Password minimal 8 karakter.";
    if (password !== String(fd.get("password2") ?? "")) errors.password2 = "Konfirmasi password tidak sama.";
    if (fd.get("agree") !== "on") errors.agree = "Anda harus menyetujui syarat dan ketentuan.";
    if (Object.keys(errors).length) return { errors };

    const dups = await prisma.affiliate.findMany({
      where: { status: { in: ["PENDING", "APPROVED", "SUSPENDED"] }, OR: [{ whatsapp }, { email }] },
    });
    if (dups.length) {
      // Pendaftaran lama (sebelum ada akun) dengan email DAN WhatsApp yang sama persis
      // bisa diklaim dengan membuat password; data tidak dibuat ganda.
      const claim = dups.length === 1 && !dups[0].passwordHash && dups[0].email === email && dups[0].whatsapp === whatsapp ? dups[0] : null;
      if (claim) {
        await prisma.affiliate.update({ where: { id: claim.id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
        await audit(null, "AFFILIATE_ACCOUNT_CLAIMED", "affiliate", claim.id, null, { email });
        affiliateId = claim.id;
        regName = claim.name;
      } else {
        const emailDup = dups.some((d) => d.email === email);
        const waDup = dups.some((d) => d.whatsapp === whatsapp);
        const hasAccount = dups.some((d) => d.passwordHash);
        const msg = hasAccount ? "sudah memiliki akun. Silakan masuk di halaman login." : "sudah terdaftar sebagai member.";
        const e2: Record<string, string> = {};
        if (emailDup) e2.email = `Email ini ${msg}`;
        if (waDup) e2.whatsapp = `Nomor WhatsApp ini ${msg}`;
        if (!emailDup && !waDup) e2.email = `Email / nomor WhatsApp ini ${msg}`;
        return { errors: e2 };
      }
    }

    if (affiliateId === undefined) {
      const a = await prisma.affiliate.create({
        data: {
          name, whatsapp, email, passwordHash: await bcrypt.hash(password, 10), address: address.slice(0, 500), province, city, country,
          gender, birthDate, addressKorea: addressKorea?.slice(0, 500) ?? null, emergencyRelation, emergencyPhone,
          enagicId: optStr(fd.get("enagicId"))?.slice(0, 50) ?? null, sponsor: optStr(fd.get("sponsor"))?.slice(0, 150) ?? null,
          agreedTerms: true, status: "PENDING",
        },
      });
      await audit(null, "AFFILIATE_REGISTERED", "affiliate", a.id, null, { name, gender });
      await notify("AFFILIATE_NEW", "Pendaftaran member baru", `${name} mendaftar sebagai member.`, `/admin/affiliates/${a.id}`);
      affiliateId = a.id;
      regName = name;
      // Notifikasi email/WhatsApp (bila diaktifkan di Pengaturan); gagal kirim tidak menggagalkan pendaftaran.
      void sendAffiliateEmail("registered", { name, email });
      void sendAffiliateWa("registered", { name, whatsapp, email });
      void notifyAdminNewAffiliate({ name, whatsapp, email });
    }
  } catch (e) {
    console.error(e);
    return { error: "Terjadi kesalahan. Silakan coba lagi." };
  }
  if (affiliateId === undefined) return { error: "Terjadi kesalahan. Silakan coba lagi." };
  await startAffiliateSession(affiliateId); // login otomatis
  return { ok: true, name: regName };
}

// Pembatas sederhana per IP (di memori) agar endpoint cek email tidak dipakai menebak banyak alamat.
const hits = new Map<string, { n: number; t: number }>();

/** Cek langsung (saat mengetik) apakah email sudah punya akun member. Bentuk validasinya sama dengan saat submit. */
export async function checkEmailTaken(raw: string): Promise<{ taken: boolean }> {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) return { taken: false };
  const { headers } = await import("next/headers");
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.t > 60_000) hits.set(ip, { n: 1, t: now });
  else if (++rec.n > 30) return { taken: false }; // lewat batas: abaikan; submit tetap memvalidasi
  const found = await prisma.affiliate.findFirst({
    where: { email, status: { in: ["PENDING", "APPROVED", "SUSPENDED"] }, passwordHash: { not: null } },
    select: { id: true },
  });
  return { taken: Boolean(found) };
}
