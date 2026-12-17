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

/** Notifikasi WhatsApp ke member saat ada pendaftar lewat link promosinya. */
export type MemberLeadEvent = "memberLead" | "memberEvent" | "memberTiketOrder" | "memberTiketLunas";

const V_PENDAFTAR = [
  { kode: "{nama_member}", arti: "Nama member" },
  { kode: "{nama}", arti: "Nama pendaftar" },
  { kode: "{whatsapp}", arti: "WhatsApp pendaftar" },
  { kode: "{email}", arti: "Email pendaftar" },
];
const V_EVENT = [{ kode: "{event}", arti: "Nama event" }, { kode: "{jadwal}", arti: "Tanggal & jam event" }];
const V_TIKET = [{ kode: "{tiket}", arti: "Jenis tiket" }, { kode: "{invoice}", arti: "Nomor invoice" }, { kode: "{total}", arti: "Total bayar" }];
const V_LINK = { kode: "{link_portal}", arti: "Link portal member" };

export const MEMBER_EVENT_INFO: Record<MemberLeadEvent, { judul: string; kapan: string; vars: { kode: string; arti: string }[] }> = {
  memberLead: {
    judul: "Pendaftar program baru",
    kapan: "Dikirim ke member saat ada yang mendaftar program (mis. Bisnis di Korea) lewat link-nya.",
    vars: [...V_PENDAFTAR, { kode: "{kota}", arti: "Kota pendaftar" }, { kode: "{program}", arti: "Nama program" }, V_LINK],
  },
  memberEvent: {
    judul: "Pendaftar event gratis",
    kapan: "Dikirim ke member saat ada yang mendaftar event gratis lewat link-nya.",
    vars: [...V_PENDAFTAR, ...V_EVENT, V_LINK],
  },
  memberTiketOrder: {
    judul: "Pesanan tiket baru (belum bayar)",
    kapan: "Dikirim ke member saat ada yang memesan tiket event berbayar lewat link-nya.",
    vars: [...V_PENDAFTAR, ...V_EVENT, ...V_TIKET, V_LINK],
  },
  memberTiketLunas: {
    judul: "Tiket lunas",
    kapan: "Dikirim ke member saat pesanan tiket dari link-nya sudah dibayar lunas.",
    vars: [...V_PENDAFTAR, ...V_EVENT, ...V_TIKET, V_LINK],
  },
};

export const MEMBER_WA_DEFAULTS: Record<MemberLeadEvent, string> = {
  memberLead:
    "*Pendaftar baru lewat link Anda* 🎉\n\nHalo {nama_member}, ada yang baru mendaftar program *{program}*.\n\nNama: {nama}\nWhatsApp: {whatsapp}\nEmail: {email}\nKota: {kota}\n\nSegera follow up ya. Detail di portal:\n{link_portal}",
  memberEvent:
    "*Pendaftar event baru* 🎉\n\nHalo {nama_member}, ada yang mendaftar *{event}* ({jadwal}) lewat link Anda.\n\nNama: {nama}\nWhatsApp: {whatsapp}\nEmail: {email}\n\nDetail peserta:\n{link_portal}",
  memberTiketOrder:
    "*Pesanan tiket baru* 🎟️\n\nHalo {nama_member}, ada yang memesan tiket *{event}* ({jadwal}) lewat link Anda. Status: *menunggu pembayaran*.\n\nNama: {nama}\nWhatsApp: {whatsapp}\nEmail: {email}\nTiket: {tiket}\nInvoice: {invoice}\nTotal: {total}\n\nBantu ingatkan pembayarannya ya. Detail:\n{link_portal}",
  memberTiketLunas:
    "*Tiket lunas* ✅\n\nHalo {nama_member}, pesanan tiket *{event}* ({jadwal}) dari link Anda sudah dibayar.\n\nNama: {nama}\nWhatsApp: {whatsapp}\nTiket: {tiket}\nInvoice: {invoice}\nTotal: {total}\n\nDetail:\n{link_portal}",
};

export const MAKS_PESAN = 2000;

/** Ganti {variabel} pada template; variabel tak dikenal dibiarkan kosong. */
export function isiTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "").replace(/[ \t]+\n/g, "\n").trim();
}
