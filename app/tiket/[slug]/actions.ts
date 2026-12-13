"use server";

import { redirect } from "next/navigation";
import { fail, type ActionState } from "@/lib/action";
import { normalizeWa, optStr, str, toInt } from "@/lib/utils";
import { prisma } from "@/lib/db";
import { fieldsOf } from "@/lib/event-form";
import { createTicketOrder } from "@/lib/services/ticket";
import { newTicketCode } from "@/lib/services/order";

/** Validasi isian publik mengikuti susunan form event; mengembalikan jawaban bidang custom. */
function validateFormFields(fd: FormData, formConfig: unknown) {
  const fields = fieldsOf(formConfig);
  const extra: { label: string; value: string }[] = [];
  for (const f of fields) {
    const miss = () => new Error(`${f.label} wajib diisi.`);
    if (f.key === "gender") { if (f.required && !optStr(fd.get("gender"))) throw miss(); }
    else if (f.key === "location") { if (f.required && (!optStr(fd.get("province")) || !optStr(fd.get("regency")))) throw new Error("Lengkapi provinsi dan kabupaten/kota."); }
    else if (f.key === "address") { const a = optStr(fd.get("address")) ?? ""; if (f.required && a.length < 8) throw new Error("Alamat lengkap minimal 8 karakter."); }
    else if (f.key === "email" || f.key === "motivation") { if (f.required && !optStr(fd.get(f.key))) throw miss(); }
    else if (f.key === "custom") {
      const vals = (f.type === "checkbox" ? fd.getAll(`x_${f.id}`) : [fd.get(`x_${f.id}`)]).map((v) => String(v ?? "").trim()).filter(Boolean);
      if (f.required && vals.length === 0) throw miss();
      if (vals.length === 0) continue;
      if (f.options && !vals.every((v) => f.options!.includes(v))) throw new Error(`Pilihan untuk "${f.label}" tidak valid.`);
      if (f.type === "number" && !vals.every((v) => Number.isFinite(Number(v)))) throw new Error(`"${f.label}" harus berupa angka.`);
      extra.push({ label: f.label, value: vals.join(", ").slice(0, 1000) });
    }
  }
  return extra;
}

/** Pendaftaran event GRATIS: tanpa tiket & pembayaran, langsung tercatat sebagai peserta. */
export async function registerFreeEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    if (str(fd.get("website"))) throw new Error("Permintaan ditolak."); // honeypot anti-bot
    const ev = await prisma.event.findUnique({ where: { id: toInt(fd.get("eventId")) } });
    if (!ev || ev.status !== "PUBLISHED") throw new Error("Event tidak tersedia.");
    if (ev.isPaid) throw new Error("Event ini berbayar, silakan beli tiket.");
    if ((ev.endAt ?? ev.startAt) < new Date()) throw new Error("Event sudah berakhir.");
    const name = str(fd.get("name"));
    if (name.length < 2) throw new Error("Nama wajib diisi.");
    const wa = normalizeWa(str(fd.get("whatsapp")));
    if (wa.length < 10 || wa.length > 15) throw new Error("Nomor WhatsApp tidak valid.");
    const extra = validateFormFields(fd, ev.formConfig);

    const active = { eventId: ev.id, status: { not: "CANCELLED" } };
    if (await prisma.eventParticipant.findFirst({ where: { ...active, whatsapp: wa } })) throw new Error("Nomor WhatsApp ini sudah terdaftar di event ini.");
    if (ev.capacity > 0 && (await prisma.eventParticipant.count({ where: active })) >= ev.capacity) throw new Error("Maaf, kuota peserta event sudah penuh.");

    const ref = optStr(fd.get("ref"));
    const aff = ref ? await prisma.affiliate.findUnique({ where: { code: ref.toUpperCase() }, select: { id: true, status: true } }) : null;
    const gender = optStr(fd.get("gender"));
    await prisma.eventParticipant.create({
      data: {
        eventId: ev.id,
        name,
        whatsapp: wa,
        email: optStr(fd.get("email")),
        gender: gender === "L" || gender === "P" ? gender : null,
        address: optStr(fd.get("address"))?.slice(0, 300),
        province: optStr(fd.get("province"))?.slice(0, 100),
        regency: optStr(fd.get("regency"))?.slice(0, 100),
        motivation: optStr(fd.get("motivation"))?.slice(0, 1000),
        extra: extra.length ? extra : undefined,
        affiliateId: aff && aff.status === "APPROVED" ? aff.id : null,
        ticketCode: newTicketCode(),
      },
    });
    return { ok: true, message: "Pendaftaran berhasil." };
  } catch (e) {
    return fail(e);
  }
}

/** Pembelian tiket publik → order TICKET (menunggu bayar) → halaman invoice. */
export async function buyTicket(_: ActionState, fd: FormData): Promise<ActionState> {
  let orderNo: string;
  try {
    if (str(fd.get("website"))) throw new Error("Permintaan ditolak."); // honeypot anti-bot
    // Validasi mengikuti susunan form event (bisa diubah admin).
    const tt = await prisma.ticketType.findUnique({ where: { id: toInt(fd.get("ticketTypeId")) }, select: { event: { select: { formConfig: true } } } });
    const extra = validateFormFields(fd, tt?.event.formConfig);
    const { order } = await createTicketOrder({
      ticketTypeId: toInt(fd.get("ticketTypeId")),
      quantity: toInt(fd.get("quantity"), 1),
      name: str(fd.get("name")),
      whatsapp: str(fd.get("whatsapp")),
      email: optStr(fd.get("email")),
      ref: optStr(fd.get("ref")),
      gender: optStr(fd.get("gender")),
      address: optStr(fd.get("address")),
      province: optStr(fd.get("province")),
      regency: optStr(fd.get("regency")),
      motivation: optStr(fd.get("motivation")),
      extra,
    });
    orderNo = order.orderNo;
  } catch (e) {
    return fail(e);
  }
  redirect(`/bayar/${orderNo}`);
}
