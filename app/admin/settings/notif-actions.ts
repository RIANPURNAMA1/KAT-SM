"use server";

import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { getEmailSettings, saveEmailSettings, sendTestEmail } from "@/lib/mail";
import { AFF_EVENT_INFO, type AffEvent } from "@/lib/notif-template";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EVENTS = Object.keys(AFF_EVENT_INFO) as AffEvent[];
const cut = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

/** Simpan pengaturan email. Password kosong = pertahankan yang tersimpan. */
export async function saveEmailSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("setting", "update");
    const cur = await getEmailSettings();
    const port = parseInt(String(fd.get("port")), 10);
    const templates = Object.fromEntries(EVENTS.map((e) => [e, { subject: cut(fd.get(`${e}_subject`), 200) || cur.templates[e].subject, message: cut(fd.get(`${e}_message`), 2000) || cur.templates[e].message }])) as typeof cur.templates;
    const s = {
      enabled: fd.get("enabled") === "on",
      host: cut(fd.get("host"), 255), port: Number.isInteger(port) && port > 0 && port < 65536 ? port : 587,
      secure: fd.get("secure") === "on", user: cut(fd.get("user"), 255),
      fromName: cut(fd.get("fromName"), 100), fromEmail: cut(fd.get("fromEmail"), 255), templates,
      adminEmails: String(fd.get("adminEmails") ?? "").split(/[\n,;\s]+/).map((x) => x.trim()).filter(Boolean).slice(0, 10),
    };
    if (s.fromEmail && !EMAIL_RE.test(s.fromEmail)) throw new Error("Email pengirim tidak valid.");
    if (s.adminEmails.some((x) => !EMAIL_RE.test(x))) throw new Error("Ada alamat email admin yang tidak valid.");
    const password = String(fd.get("password") ?? "");
    if (s.enabled) {
      if (!s.host || !s.user || !s.fromEmail) throw new Error("Lengkapi host, username, dan email pengirim sebelum mengaktifkan.");
      if (!password && !cur.hasPassword) throw new Error("Isi password SMTP sebelum mengaktifkan.");
    }
    await saveEmailSettings(s, password);
    await audit(actor, "SETTING_CHANGED", "setting", "email", { enabled: cur.enabled, host: cur.host, user: cur.user }, { enabled: s.enabled, host: s.host, user: s.user, passwordChanged: !!password });
    return { ok: true, message: "Pengaturan email disimpan." };
  } catch (e) { return fail(e); }
}

/** Kirim email uji ke satu alamat memakai pengaturan yang sudah tersimpan. */
export async function sendTestEmailAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAction("setting", "update");
    const to = cut(fd.get("to"), 255);
    if (!EMAIL_RE.test(to)) throw new Error("Masukkan alamat email tujuan yang valid.");
    await sendTestEmail(to);
    return { ok: true, message: `Email uji terkirim ke ${to}.` };
  } catch (e) { return fail(e); }
}
