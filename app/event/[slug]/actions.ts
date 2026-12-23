"use server";

import { pastikanKodeUnik } from "@/lib/kode-unik";
import { redirect } from "next/navigation";
import { type ActionState } from "@/lib/action";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { normalizeWa, optStr, str, toInt } from "@/lib/utils";
import { prisma } from "@/lib/db";
import { fieldsOf } from "@/lib/event-form";
import { createTicketOrder } from "@/lib/services/ticket";
import { newTicketCode } from "@/lib/services/order";
import { normalizeAffiliateCode } from "@/lib/affiliate-code";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Galat yang aman ditampilkan ke pengunjung publik (selain itu disamarkan). */
class PublicError extends Error {}
const bad = (msg: string) => new PublicError(msg);

/** Galat publik: tampilkan pesan validasi, samarkan galat internal (mis. Prisma) agar detail DB tidak bocor. */
function publicFail(e: unknown): ActionState {
  if (e instanceof PublicError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Terjadi kesalahan sistem. Silakan coba lagi atau hubungi admin." };
}

/**
 * Validasi & rapikan isian form publik mengikuti susunan form event.
 * Hanya bidang yang ada di susunan form yang diterima; panjang dibatasi sesuai kolom DB.
 */
function parsePublicForm(fd: FormData, formConfig: unknown) {
  const fields = fieldsOf(formConfig);
  const has = (k: string) => fields.some((f) => f.key === k);
  const val = (k: string, max: number) => (has(k) ? optStr(fd.get(k))?.slice(0, max) ?? null : null);

  const name = str(fd.get("name")).replace(/\s+/g, " ");
  if (name.length < 2) throw bad("Nama wajib diisi (minimal 2 karakter).");
  if (name.length > 150) throw bad("Nama maksimal 150 karakter.");
  const rawWa = str(fd.get("whatsapp"));
  if (/[^\d\s+()\-.]/.test(rawWa)) throw bad("Nomor WhatsApp hanya boleh berisi angka.");
  const whatsapp = normalizeWa(rawWa);
  if (!/^62\d{8,13}$/.test(whatsapp)) throw bad("Nomor WhatsApp tidak valid. Contoh: 081234567890.");

  const email = val("email", 191)?.toLowerCase() ?? null;
  if (email && !EMAIL_RE.test(email)) throw bad("Format email tidak valid.");
  const gender = val("gender", 1);
  if (gender && gender !== "L" && gender !== "P") throw bad("Jenis kelamin tidak valid.");
  const loc = (k: "province" | "regency") => (has("location") ? optStr(fd.get(k))?.slice(0, 100) ?? null : null);
  const province = loc("province");
  const regency = loc("regency");
  const address = val("address", 300);
  const motivation = val("motivation", 1000);

  const extra: { label: string; value: string }[] = [];
  for (const f of fields) {
    const miss = () => bad(`${f.label} wajib diisi.`);
    if (f.key === "gender") { if (f.required && !gender) throw miss(); }
    else if (f.key === "location") { if (f.required && (!province || !regency)) throw bad("Lengkapi provinsi dan kabupaten/kota."); }
    else if (f.key === "address") { if (f.required && (address ?? "").length < 8) throw bad("Alamat lengkap minimal 8 karakter."); }
    else if (f.key === "email") { if (f.required && !email) throw miss(); }
    else if (f.key === "motivation") { if (f.required && !motivation) throw miss(); }
    else if (f.key === "custom") {
      const vals = (f.type === "checkbox" ? fd.getAll(`x_${f.id}`) : [fd.get(`x_${f.id}`)]).map((v) => String(v ?? "").trim()).filter(Boolean);
      if (f.required && vals.length === 0) throw miss();
      if (vals.length === 0) continue;
      if (f.options && !vals.every((v) => f.options!.includes(v))) throw bad(`Pilihan untuk "${f.label}" tidak valid.`);
      if (f.type === "number" && !vals.every((v) => Number.isFinite(Number(v)))) throw bad(`"${f.label}" harus berupa angka.`);
      if (f.type === "date" && !vals.every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v))) throw bad(`"${f.label}" harus berupa tanggal.`);
      extra.push({ label: f.label, value: vals.join(", ").slice(0, 1000) });
    }
  }
  return { name, whatsapp, email, gender, province, regency, address, motivation, extra };
}

/** Honeypot + rate limit per IP untuk form publik. */
async function guard(fd: FormData, scope: string) {
  if (str(fd.get("website"))) throw bad("Permintaan ditolak."); // honeypot anti-bot
  rateLimit(`${scope}:${await clientIp()}`, 30, 10 * 60_000); // longgar: peserta bisa berbagi IP (wifi venue / operator seluler)
}

/** Pendaftaran event GRATIS: tanpa tiket & pembayaran, langsung tercatat sebagai peserta. */
export async function registerFreeEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    try { await guard(fd, "free-event"); } catch (e) { throw bad((e as Error).message); }
    const ev = await prisma.event.findUnique({ where: { id: toInt(fd.get("eventId")) } });
    if (!ev || ev.status !== "PUBLISHED") throw bad("Event tidak tersedia.");
    if (ev.isPaid) throw bad("Event ini berbayar, silakan beli tiket.");
    if ((ev.endAt ?? ev.startAt) < new Date()) throw bad("Event sudah berakhir.");
    const d = parsePublicForm(fd, ev.formConfig);

    const ref = optStr(fd.get("ref"))?.slice(0, 30);
    const aff = ref ? await prisma.affiliate.findUnique({ where: { code: normalizeAffiliateCode(ref) }, select: { id: true, status: true } }) : null;

    // Kunci baris event agar cek duplikat & kapasitas + insert atomik (aman dari pendaftaran bersamaan).
    const peserta = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM events WHERE id = ${ev.id} FOR UPDATE`;
      const active = { eventId: ev.id, status: { not: "CANCELLED" } };
      if (await tx.eventParticipant.findFirst({ where: { ...active, whatsapp: d.whatsapp }, select: { id: true } })) throw bad("Nomor WhatsApp ini sudah terdaftar di event ini.");
      if (d.email && (await tx.eventParticipant.findFirst({ where: { ...active, email: d.email }, select: { id: true } }))) throw bad("Email ini sudah terdaftar di event ini.");
      if (ev.capacity > 0 && (await tx.eventParticipant.count({ where: active })) >= ev.capacity) throw bad("Maaf, kuota peserta event sudah penuh.");
      return tx.eventParticipant.create({
        data: {
          eventId: ev.id,
          name: d.name,
          whatsapp: d.whatsapp,
          email: d.email,
          gender: d.gender,
          address: d.address,
          province: d.province,
          regency: d.regency,
          motivation: d.motivation,
          extra: d.extra.length ? d.extra : undefined,
          affiliateId: aff && aff.status === "APPROVED" ? aff.id : null,
          ticketCode: newTicketCode(),
        },
      });
    });
    // Kabari member pemilik link lewat WhatsApp (tidak menahan respons).
    if (peserta.affiliateId) {
      void import("@/lib/member-wa").then((m) => m.kabariPesertaEvent(peserta.id)).catch(() => {});
    }
    return { ok: true, message: "Pendaftaran berhasil." };
  } catch (e) {
    return publicFail(e);
  }
}

/**
 * Cek langsung (saat mengetik) apakah nomor WA / email sudah terdaftar di event gratis ini.
 * Hanya mengembalikan true/false; submit tetap memvalidasi ulang.
 */
export async function checkFreeEventDuplicate(
  eventId: number,
  rawWa: string,
  rawEmail: string,
): Promise<{ whatsapp: boolean; email: boolean }> {
  const none = { whatsapp: false, email: false };
  try {
    rateLimit(`dup-check:${await clientIp()}`, 60, 60_000);
  } catch {
    return none; // lewat batas: abaikan, submit tetap memvalidasi
  }
  const id = Number(eventId);
  if (!Number.isInteger(id) || id <= 0) return none;
  const wa = normalizeWa(String(rawWa ?? ""));
  const email = String(rawEmail ?? "").trim().toLowerCase();
  const waOk = /^62\d{8,13}$/.test(wa);
  const emailOk = EMAIL_RE.test(email) && email.length <= 191;
  if (!waOk && !emailOk) return none;
  const active = { eventId: id, status: { not: "CANCELLED" } };
  const [w, e] = await Promise.all([
    waOk ? prisma.eventParticipant.findFirst({ where: { ...active, whatsapp: wa }, select: { id: true } }) : null,
    emailOk ? prisma.eventParticipant.findFirst({ where: { ...active, email }, select: { id: true } }) : null,
  ]);
  return { whatsapp: !!w, email: !!e };
}

/** Pembelian tiket publik → order TICKET (menunggu bayar) → halaman invoice. */
export async function buyTicket(_: ActionState, fd: FormData): Promise<ActionState> {
  let orderNo: string;
  try {
    try { await guard(fd, "buy-ticket"); } catch (e) { throw bad((e as Error).message); }
    // Validasi mengikuti susunan form event (bisa diubah admin).
    const ticketTypeId = toInt(fd.get("ticketTypeId"));
    const tt = await prisma.ticketType.findUnique({ where: { id: ticketTypeId }, select: { isActive: true, event: { select: { formConfig: true, status: true, isPaid: true } } } });
    if (!tt || !tt.isActive || tt.event.status !== "PUBLISHED" || !tt.event.isPaid) throw bad("Tiket tidak tersedia.");
    const d = parsePublicForm(fd, tt.event.formConfig);
    let order;
    try {
      ({ order } = await createTicketOrder({
        ticketTypeId,
        quantity: 1,
        ref: optStr(fd.get("ref"))?.slice(0, 30),
        ...d,
      }));
    } catch (e) {
      // Galat validasi bisnis dari service (stok habis, event berakhir, dsb) aman ditampilkan.
      if (e instanceof Error && !e.name.startsWith("PrismaClient")) throw bad(e.message);
      throw e;
    }
    await pastikanKodeUnik(order.id, Number(fd.get("kodeUnik")));
    orderNo = order.orderNo;
  } catch (e) {
    return publicFail(e);
  }
  redirect(`/bayar/${orderNo}`);
}
