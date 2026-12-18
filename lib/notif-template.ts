/** Template notifikasi affiliate (email & WhatsApp). Murni tanpa database agar bisa dipakai di client. */

export type AffEvent = "registered" | "approved" | "rejected";

export const AFF_EVENT_INFO: Record<AffEvent, { judul: string; kapan: string; vars: { kode: string; arti: string }[] }> = {
  registered: {
    judul: "Pendaftaran diterima",
    kapan: "Dikirim ke calon member begitu selesai mendaftar.",
    vars: [{ kode: "{nama}", arti: "Nama member" }, { kode: "{link_login}", arti: "Link login" }],
  },
  approved: {
    judul: "Pendaftaran disetujui",
    kapan: "Dikirim saat admin menyetujui pendaftaran dan kode member dibuat.",
    vars: [{ kode: "{nama}", arti: "Nama member" }, { kode: "{kode}", arti: "Kode member" }, { kode: "{link_login}", arti: "Link login" }],
  },
  rejected: {
    judul: "Pendaftaran ditolak",
    kapan: "Dikirim saat admin menolak pendaftaran.",
    vars: [{ kode: "{nama}", arti: "Nama member" }, { kode: "{alasan}", arti: "Alasan penolakan (bila diisi)" }],
  },
};

export const EMAIL_DEFAULTS: Record<AffEvent, { subject: string; message: string }> = {
  registered: {
    subject: "Pendaftaran member Digital Support System Sukses Mendunia diterima",
    message: "Halo {nama}, terima kasih sudah mendaftar sebagai member Digital Support System Sukses Mendunia. Pendaftaran Anda sedang diverifikasi oleh tim kami. Kami akan memberi kabar begitu akun Anda aktif.",
  },
  approved: {
    subject: "Selamat! Akun member Digital Support System Sukses Mendunia Anda aktif",
    message: "Halo {nama}, pendaftaran Anda sudah disetujui. Kode member Anda: {kode}. Silakan login untuk mulai membuat link promosi.",
  },
  rejected: {
    subject: "Pendaftaran member Digital Support System Sukses Mendunia belum dapat disetujui",
    message: "Halo {nama}, mohon maaf, pendaftaran member Anda belum dapat kami setujui. {alasan}",
  },
};

export const WA_DEFAULTS: Record<AffEvent | "adminNew", string> = {
  registered: "*Halo, {nama}!*\n\nTerima kasih sudah mendaftar sebagai affiliate KAT SM. Pendaftaran Anda sedang diverifikasi oleh tim kami.\n\nAnda bisa login di sini untuk melihat statusnya:\n{link_login}",
  approved: "*Selamat, {nama}!* 🎉\n\nPendaftaran affiliate Anda sudah disetujui.\nKode affiliate Anda: *{kode}*\n\nLogin untuk mulai membuat link promosi:\n{link_login}",
  rejected: "Halo {nama}, mohon maaf, pendaftaran affiliate Anda belum dapat kami setujui.\n{alasan}",
  adminNew: "*Pendaftaran affiliate baru*\n\nNama: {nama}\nWhatsApp: {whatsapp}\nEmail: {email}\n\nVerifikasi di: {link_admin}",
};

export const MAKS_PESAN = 2000;

/** Ganti {variabel} pada template; variabel tak dikenal dibiarkan kosong. */
export function isiTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "").replace(/[ \t]+\n/g, "\n").trim();
}
