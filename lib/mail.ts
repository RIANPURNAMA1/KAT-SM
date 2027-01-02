import crypto from "crypto";
import nodemailer from "nodemailer";
import { prisma } from "@/lib/db";
import { AFF_EVENT_INFO, EMAIL_DEFAULTS, isiTemplate, type AffEvent } from "@/lib/notif-template";

/**
 * Notifikasi email platform Digital Support System Sukses Mendunia. Akun pengirim (SMTP) diatur di Admin → Pengaturan → Email
 * dan disimpan di tabel `settings`. Password SMTP dienkripsi (AES-256-GCM) dengan kunci turunan AUTH_SECRET.
 */

const K = {
  enabled: "email_enabled", host: "email_smtp_host", port: "email_smtp_port", secure: "email_smtp_secure",
  adminTo: "email_admin_recipients", user: "email_smtp_user", pass: "email_smtp_pass", fromName: "email_from_name", fromEmail: "email_from_email",
} as const;
const tplKey = (e: AffEvent, f: "subject" | "message") => `email_tpl_${e}_${f}`;
const EVENTS = Object.keys(AFF_EVENT_INFO) as AffEvent[];
const ALL_KEYS = [...Object.values(K), ...EVENTS.flatMap((e) => [tplKey(e, "subject"), tplKey(e, "message")])];

export type EmailSettings = {
  enabled: boolean; host: string; port: number; secure: boolean; user: string; fromName: string; fromEmail: string; adminEmails: string[];
  templates: Record<AffEvent, { subject: string; message: string }>; hasPassword: boolean;
};

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100").replace(/\/+$/, "");

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET belum diatur.");
  return crypto.createHash("sha256").update(`katsm-email:${secret}`).digest();
}
function encrypt(plain: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
function decrypt(payload: string) {
  const [iv, tag, enc] = payload.split(".").map((p) => Buffer.from(p, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

async function readRaw() {
  const rows = await prisma.setting.findMany({ where: { key: { in: ALL_KEYS } } });
  return new Map(rows.map((r) => [r.key, r.value]));
}

export async function getEmailSettings(): Promise<EmailSettings> {
  const m = await readRaw();
  const port = parseInt(m.get(K.port) ?? "", 10);
  return {
    enabled: m.get(K.enabled) === "1",
    host: m.get(K.host) ?? "",
    port: Number.isFinite(port) ? port : 587,
    secure: m.get(K.secure) === "1",
    user: m.get(K.user) ?? "",
    fromName: m.get(K.fromName) ?? "Digital Support System Sukses Mendunia",
    fromEmail: m.get(K.fromEmail) ?? "",
    adminEmails: (m.get(K.adminTo) ?? "").split(/[\n,;\s]+/).map((x) => x.trim()).filter(Boolean),
    templates: Object.fromEntries(EVENTS.map((e) => [e, {
      subject: m.get(tplKey(e, "subject")) || EMAIL_DEFAULTS[e].subject,
      message: m.get(tplKey(e, "message")) || EMAIL_DEFAULTS[e].message,
    }])) as EmailSettings["templates"],
    hasPassword: !!m.get(K.pass),
  };
}

/** Simpan pengaturan. `password` kosong = pertahankan password lama. */
export async function saveEmailSettings(s: Omit<EmailSettings, "hasPassword">, password?: string) {
  const entries: [string, string][] = [
    [K.enabled, s.enabled ? "1" : "0"], [K.host, s.host], [K.port, String(s.port)], [K.secure, s.secure ? "1" : "0"],
    [K.user, s.user], [K.fromName, s.fromName], [K.fromEmail, s.fromEmail], [K.adminTo, s.adminEmails.join("\n")],
    ...EVENTS.flatMap((e): [string, string][] => [[tplKey(e, "subject"), s.templates[e].subject], [tplKey(e, "message"), s.templates[e].message]]),
  ];
  if (password) entries.push([K.pass, encrypt(password)]);
  await prisma.$transaction(entries.map(([k, value]) => prisma.setting.upsert({ where: { key: k }, create: { key: k, value }, update: { value } })));
}

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function buildHtml(title: string, name: string, message: string, cta?: { label: string; url: string }) {
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#EAF4FB;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EAF4FB"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:#025B95;padding:26px 32px">
<p style="margin:0 0 6px;font-size:11px;font-weight:bold;letter-spacing:1.4px;text-transform:uppercase;color:#B8D8EE">Digital Support System Sukses Mendunia</p>
<p style="margin:0;font-size:20px;line-height:1.35;font-weight:bold;color:#ffffff">${esc(title)}</p>
</td></tr>
<tr><td style="padding:30px 32px 8px">
<p style="margin:0 0 16px;font-size:15px;color:#0f172a">Halo <b>${esc(name)}</b>,</p>
<p style="margin:0 0 26px;font-size:15px;line-height:1.75;color:#334155;white-space:pre-line">${esc(message)}</p>
${cta ? `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#025B95" style="border-radius:999px"><a href="${esc(cta.url)}" style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px">${esc(cta.label)} &rarr;</a></td></tr></table>
<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#94a3b8">Jika tombol tidak berfungsi, salin tautan ini ke browser:<br><span style="color:#025B95;word-break:break-all">${esc(cta.url)}</span></p>` : ""}
</td></tr>
<tr><td style="padding:20px 32px 26px"><p style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8">Email ini dikirim otomatis oleh Digital Support System Sukses Mendunia. Abaikan jika Anda bukan penerima yang dituju.</p></td></tr>
</table></td></tr></table></body></html>`;
}

async function transport() {
  const s = await getEmailSettings();
  const raw = (await prisma.setting.findUnique({ where: { key: K.pass } }))?.value;
  if (!s.host || !s.user || !s.fromEmail || !raw) throw new Error("Pengaturan SMTP belum lengkap.");
  let pass: string;
  try { pass = decrypt(raw); } catch { throw new Error("Password SMTP tidak bisa dibaca. Isi ulang password SMTP."); }
  const t = nodemailer.createTransport({
    host: s.host, port: s.port, secure: s.secure, auth: { user: s.user, pass },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 20_000,
  });
  return { t, s };
}

async function deliver(to: string, subject: string, text: string, html: string) {
  const { t, s } = await transport();
  await t.sendMail({ from: s.fromName ? `"${s.fromName.replace(/"/g, "")}" <${s.fromEmail}>` : s.fromEmail, to, subject, text, html });
}

/** Kirim email uji ke satu alamat. Melempar error berisi alasan bila gagal. */
export async function sendTestEmail(to: string) {
  const msg = "Ini email uji dari Digital Support System Sukses Mendunia. Jika Anda menerima email ini, pengaturan SMTP sudah benar.";
  await deliver(to, "Email uji Digital Support System Sukses Mendunia", msg, buildHtml("Email uji berhasil", "Admin", msg));
}

export type AffMail = { name: string; email: string; code?: string | null; reason?: string | null };

/** Email notifikasi ke affiliate. Tidak pernah melempar error: kegagalan hanya dicatat. */
export async function sendAffiliateEmail(event: AffEvent, aff: AffMail) {
  try {
    const s = await getEmailSettings();
    if (!s.enabled || !aff.email) return;
    const vars = { nama: aff.name, kode: aff.code ?? "", alasan: aff.reason ? `Alasan: ${aff.reason}` : "", link_login: `${appUrl()}/login` };
    const tpl = s.templates[event];
    const subject = isiTemplate(tpl.subject, vars);
    const message = isiTemplate(tpl.message, vars);
    const cta = event === "rejected" ? undefined : { label: "Login di sini", url: vars.link_login };
    await deliver(aff.email, subject, `${message}${cta ? `\n\nLogin: ${cta.url}` : ""}\n\nDigital Support System Sukses Mendunia`, buildHtml(AFF_EVENT_INFO[event].judul, aff.name, message, cta));
  } catch (e) {
    console.error(`[email] gagal kirim (${event}):`, e instanceof Error ? e.message : e);
  }
}

/**
 * Email link reset password (lupa password). Tidak pernah melempar error; mengembalikan true bila terkirim.
 * Dikirim walaupun notifikasi email umum dimatikan, asalkan SMTP sudah diisi: reset password adalah email akun, bukan promosi.
 */
export async function sendPasswordResetEmail(to: string, name: string, url: string, menit: number) {
  try {
    const title = "Atur ulang password Anda";
    const message = [
      "Kami menerima permintaan untuk mengatur ulang password akun Digital Support System Sukses Mendunia Anda.",
      `Klik tombol di bawah untuk membuat password baru. Link ini hanya bisa dipakai satu kali dan berlaku ${menit} menit.`,
      "Jika Anda tidak meminta reset password, abaikan email ini. Password Anda tidak berubah dan akun tetap aman.",
    ].join("\n\n");
    const cta = { label: "Atur ulang password", url };
    await deliver(to, "Atur ulang password akun Digital Support System Sukses Mendunia",
      `Halo ${name},\n\n${message}\n\nAtur ulang password: ${url}\n\nDigital Support System Sukses Mendunia`,
      buildHtml(title, name, message, cta));
    return true;
  } catch (e) {
    console.error("[email] gagal kirim reset password:", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Email bebas (notifikasi pesanan). Tidak pernah melempar error; mengembalikan true bila terkirim. */
export async function sendNotifEmail(to: string | string[], subject: string, title: string, name: string, message: string, cta?: { label: string; url: string }) {
  try {
    const s = await getEmailSettings();
    const list = (Array.isArray(to) ? to : [to]).filter(Boolean);
    if (!s.enabled || list.length === 0) return false;
    await deliver(list.join(", "), subject, `${message}${cta ? `\n\n${cta.label}: ${cta.url}` : ""}\n\nDigital Support System Sukses Mendunia`, buildHtml(title, name, message, cta));
    return true;
  } catch (e) {
    console.error("[email] gagal kirim notifikasi:", e instanceof Error ? e.message : e);
    return false;
  }
}
