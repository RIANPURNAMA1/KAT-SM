"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_EVENT_BANNER } from "@/lib/event-banner";
import { EventStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { can, requireAction, type CurrentAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { fail, type ActionState } from "@/lib/action";
import { saveUpload } from "@/lib/upload";
import { fromLocalInput } from "@/lib/format";
import { normalizeWa, optStr, str, toInt } from "@/lib/utils";
import { sanitizeFields } from "@/lib/event-form";
import { UNLIMITED_STOCK } from "@/lib/ticket-stock";
import { uniqueSlug } from "@/lib/services/event";
import { anggotaPanitia, hapusAnggota, MAX_ANGGOTA, tambahAnggota } from "@/lib/services/event-proposer";
import { catatHadirManual, gantiTokenCheckin, setModeCheckin, type CheckinMode } from "@/lib/services/checkin";


const DIRECT_TICKET_NAME = "Pendaftaran";

/** EVENT-001/002/005/006/007 */
export async function saveEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const id = toInt(fd.get("id"));
    const admin = await requireAction("event", id ? "update" : "create");
    const name = str(fd.get("name"));
    const category = str(fd.get("category"));
    const startAt = fromLocalInput(str(fd.get("startAt")));
    const endAt = fromLocalInput(str(fd.get("endAt")));
    if (name.length < 3) throw new Error("Nama event minimal 3 karakter.");
    if (!(await prisma.eventCategoryItem.findUnique({ where: { key: category } }))) throw new Error("Kategori tidak valid.");
    if (!startAt) throw new Error("Tanggal & waktu mulai wajib diisi.");
    if (endAt && endAt < startAt) throw new Error("Waktu selesai harus setelah waktu mulai.");
    const capacity = Math.max(0, toInt(fd.get("capacity")));
    const isPaid = str(fd.get("isPaid")) === "1";
    const poolOpenDaysBefore = Math.min(365, Math.max(0, toInt(fd.get("poolOpenDaysBefore"))));
    // Event berbayar: jenis tiket disusun di form; harga event = harga normal tiket termurah.
    type TicketIn = { id?: number; name: string; normalPrice: number; strikePrice: number | null; affiliatePrice: number; stock: number };
    let tickets: TicketIn[] = [];
    const directSale = isPaid && str(fd.get("directSale")) === "1";
    const before = id ? await prisma.event.findUniqueOrThrow({ where: { id } }) : null;
    // Cara jual mengunci setelah ada pesanan: stok dan kuota member sudah terlanjur dihitung.
    if (before && before.isPaid && isPaid && before.directSale !== directSale) {
      const used = await prisma.order.count({ where: { ticketType: { eventId: id }, status: { not: "CANCELLED" } } });
      if (used) throw new Error("Cara jual tidak bisa diubah karena event ini sudah punya pesanan.");
    }
    if (directSale) {
      const amount = Math.floor(Number(str(fd.get("directPrice"))));
      const strike = Math.floor(Number(str(fd.get("directStrikePrice"))));
      if (!(amount >= 1000 && amount <= 100_000_000)) throw new Error("Harga per peserta harus Rp1.000–Rp100.000.000.");
      if (strike > 0 && !(strike > amount && strike <= 100_000_000)) throw new Error("Harga coret harus lebih besar dari harga per peserta.");
      // Halaman bayar & persetujuan berbasis tiket, jadi disimpan sebagai satu jenis tiket yang tidak ditampilkan ke member.
      const own = id ? await prisma.ticketType.findFirst({ where: { eventId: id, name: DIRECT_TICKET_NAME } }) : null;
      tickets = [{ id: own?.id, name: DIRECT_TICKET_NAME, normalPrice: amount, strikePrice: strike > 0 ? strike : null, affiliatePrice: amount, stock: capacity || UNLIMITED_STOCK }];
    } else if (isPaid) {
      try { tickets = JSON.parse(str(fd.get("tickets")) || "[]"); } catch { throw new Error("Data tiket tidak valid."); }
      if (!Array.isArray(tickets) || tickets.length === 0) throw new Error("Event berbayar perlu minimal satu jenis tiket.");
      tickets = tickets.map((t) => ({ id: t.id ? Number(t.id) : undefined, name: String(t.name ?? "").trim(), normalPrice: Math.floor(Number(t.normalPrice)), strikePrice: Number(t.strikePrice) > 0 ? Math.floor(Number(t.strikePrice)) : null, affiliatePrice: Math.floor(Number(t.affiliatePrice)), stock: Math.floor(Number(t.stock)) }));
      for (const t of tickets) {
        if (t.name.length < 2) throw new Error("Nama jenis tiket wajib diisi.");
        if (!(t.normalPrice >= 1000 && t.normalPrice <= 100_000_000)) throw new Error(`Harga normal tiket "${t.name}" harus Rp1.000–Rp100.000.000.`);
        if (!(t.affiliatePrice >= 0) || t.affiliatePrice > t.normalPrice) throw new Error(`Harga member tiket "${t.name}" tidak boleh melebihi harga normal.`);
        if (!(t.stock >= 1)) throw new Error(`Stok tiket "${t.name}" minimal 1.`);
        if (t.strikePrice != null && !(t.strikePrice > t.normalPrice && t.strikePrice <= 100_000_000)) throw new Error(`Harga coret tiket "${t.name}" harus lebih besar dari harga normal.`);
      }
      // Stok mengikuti kapasitas: 0 = tanpa batas; satu tiket = kapasitas; beberapa tiket total stok ≤ kapasitas.
      if (capacity === 0) tickets = tickets.map((t) => ({ ...t, stock: UNLIMITED_STOCK }));
      else if (tickets.length === 1) tickets = [{ ...tickets[0], stock: capacity }];
      else {
        const total = tickets.reduce((a, t) => a + t.stock, 0);
        if (total > capacity) throw new Error(`Total stok tiket (${total}) melebihi kapasitas event (${capacity}). Kurangi stok atau naikkan kapasitas.`);
      }
    }
    const price = isPaid ? Math.min(...tickets.map((t) => t.normalPrice)) : 0;
    // Event gratis: harga coret opsional (centang "Pakai harga coret"). Event berbayar memakai harga coret per tiket.
    let strikePrice: number | null = null;
    if (!isPaid && str(fd.get("freeStrike")) === "1") {
      strikePrice = Math.floor(Number(str(fd.get("freeStrikePrice"))));
      if (!(strikePrice >= 1000 && strikePrice <= 100_000_000)) throw new Error("Harga coret event gratis harus Rp1.000–Rp100.000.000.");
    }
    // Amunisi Promosi divalidasi (dan poster di-upload) sebelum event disimpan.
    const promos = can(admin, "affiliate", id ? "update" : "create") && fd.has("promos") ? await readPromos(fd) : null;
    const slug = await uniqueSlug("event", str(fd.get("slug")) || name, id || undefined);
    const banner = await saveUpload(fd.get("banner"), "banners");
    const poster = await saveUpload(fd.get("poster"), "banners");

    const data = {
      name,
      slug,
      category,
      description: optStr(fd.get("description")),
      startAt,
      endAt,
      location: optStr(fd.get("location")),
      groupUrl: (() => { const g = optStr(fd.get("groupUrl")); if (g && !/^https?:\/\//i.test(g)) throw new Error("Link grup harus diawali http:// atau https://"); return g; })(),
      capacity,
      poolOpenDaysBefore,
      isPaid,
      directSale,
      price,
      strikePrice,
      formConfig: (() => { try { return sanitizeFields(JSON.parse(str(fd.get("formConfig")) || "null")) as unknown as Prisma.InputJsonValue; } catch { throw new Error("Susunan form pendaftaran tidak valid."); } })(),
      // File baru menggantikan banner lama; tanpa file baru, removeBanner=1 mengosongkan banner.
      // File baru menggantikan banner lama. Event baru tanpa banner, atau banner yang dihapus, memakai banner bawaan.
      ...(banner ? { bannerUrl: banner } : !id || str(fd.get("removeBanner")) === "1" ? { bannerUrl: DEFAULT_EVENT_BANNER } : {}),
      // Poster halaman tiket: file baru menggantikan; removePoster=1 mengosongkan (halaman tiket kembali memakai banner).
      ...(poster ? { posterUrl: poster } : str(fd.get("removePoster")) === "1" ? { posterUrl: null } : {}),
    };
    let eventId = id;
    if (id) {
      const after = await prisma.event.update({ where: { id }, data });
      await audit(admin, "EVENT_UPDATED", "event", id, before, after);
    } else {
      const ev = await prisma.event.create({ data });
      eventId = ev.id;
      await audit(admin, "EVENT_CREATED", "event", ev.id, null, ev);
    }
    await syncTickets(admin, eventId, isPaid, tickets);
    if (promos) await syncPromos(admin, eventId, promos);
    // Event baru → ke halaman detail agar link pendaftaran langsung terlihat.
    return { ok: true, message: id ? `Perubahan event "${name}" berhasil disimpan.` : `Event "${name}" berhasil ditambahkan.`, redirectTo: `/admin/events/${eventId}` };
  } catch (e) {
    return fail(e);
  }
}

type PromoIn = { id?: number; kind: "POSTER" | "VIDEO"; title: string; url: string; caption: string | null; description: string | null; isActive: boolean };
const PROMO_PREFIX = "/uploads/promo/";

/** Baca & validasi daftar Amunisi Promosi dari form event; poster baru langsung di-upload. */
async function readPromos(fd: FormData): Promise<PromoIn[]> {
  let raw: unknown;
  try { raw = JSON.parse(str(fd.get("promos")) || "[]"); } catch { throw new Error("Data amunisi promosi tidak valid."); }
  if (!Array.isArray(raw)) throw new Error("Data amunisi promosi tidak valid.");
  if (raw.length > 30) throw new Error("Maksimal 30 materi promosi per event.");
  const out: PromoIn[] = [];
  for (const [i, r] of (raw as Record<string, unknown>[]).entries()) {
    const kind = r.kind === "VIDEO" ? "VIDEO" : "POSTER";
    const label = `Materi promosi #${i + 1}`;
    const title = String(r.title ?? "").trim();
    if (title.length < 3 || title.length > 150) throw new Error(`${label}: judul 3–150 karakter.`);
    const id = Number(r.id) > 0 ? Math.floor(Number(r.id)) : undefined;
    let url = "";
    if (kind === "VIDEO") {
      url = String(r.url ?? "").trim();
      if (!/^https?:\/\//i.test(url) || url.length > 500) throw new Error(`${label}: isi link video (http/https).`);
    } else {
      const key = String(r.key ?? "").replace(/[^a-z0-9]/gi, "");
      const up = key ? await saveUpload(fd.get(`promoImage_${key}`), "promo") : null;
      if (up) url = up;
      else if (!id) throw new Error(`${label}: upload gambar poster (JPG/PNG/WEBP, maks. 4 MB).`);
    }
    const caption = String(r.caption ?? "").trim().slice(0, 5000) || null;
    const description = String(r.description ?? "").trim().slice(0, 1000) || null;
    out.push({ id, kind, title, url, caption, description, isActive: r.isActive !== false });
  }
  return out;
}

async function removePromoFile(url: string | null | undefined) {
  if (!url || !url.startsWith(PROMO_PREFIX) || /[\\/]\.\./.test(url)) return;
  if (await prisma.promoMaterial.count({ where: { url } })) return;
  await unlink(path.join(process.cwd(), "public", url)).catch(() => {});
}

/** Samakan Amunisi Promosi milik event dengan isian form: ubah, tambah, hapus, dan urutan. */
async function syncPromos(admin: CurrentAdmin, eventId: number, rows: PromoIn[]) {
  const existing = await prisma.promoMaterial.findMany({ where: { eventId } });
  const keep = new Set<number>();
  for (const kind of ["POSTER", "VIDEO"] as const) {
    const list = rows.filter((r) => r.kind === kind);
    if (!list.length) continue;
    // Urutan mengikuti form: pakai ulang slot urutan materi lama event ini, materi baru di belakang.
    const slots = existing.filter((e) => e.kind === kind && list.some((r) => r.id === e.id)).map((e) => e.sortOrder).sort((a, b) => a - b);
    let next = ((await prisma.promoMaterial.aggregate({ where: { kind }, _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 1;
    while (slots.length < list.length) slots.push(next++);
    for (const [k, r] of list.entries()) {
      const cur = r.id ? existing.find((e) => e.id === r.id) : undefined;
      const data = { title: r.title, caption: r.caption, description: r.description, isActive: r.isActive, sortOrder: slots[k] };
      if (cur) {
        if (!can(admin, "affiliate", "update")) { keep.add(cur.id); continue; }
        const after = await prisma.promoMaterial.update({ where: { id: cur.id }, data: { ...data, ...(r.url ? { url: r.url } : {}) } });
        keep.add(cur.id);
        if (cur.url !== after.url) await removePromoFile(cur.url);
        await audit(admin, "PROMO_MATERIAL_UPDATED", "affiliate", cur.id, cur, after);
      } else if (r.url && can(admin, "affiliate", "create")) {
        const c = await prisma.promoMaterial.create({ data: { ...data, kind, url: r.url, eventId } });
        await audit(admin, "PROMO_MATERIAL_CREATED", "affiliate", c.id, null, c);
      }
    }
  }
  if (can(admin, "affiliate", "delete")) {
    for (const e of existing.filter((x) => !keep.has(x.id))) {
      await prisma.promoMaterial.delete({ where: { id: e.id } });
      await removePromoFile(e.url);
      await audit(admin, "PROMO_MATERIAL_DELETED", "affiliate", e.id, e, null);
    }
  }
  revalidatePath("/admin/promo-materials");
  revalidatePath("/member/tools/amunisi");
  revalidatePath(`/member/events/${eventId}`);
}

/** Samakan jenis tiket event dengan isian form: ubah, tambah, dan hapus/nonaktifkan yang dibuang. */
async function syncTickets(admin: { id: number; name: string }, eventId: number, isPaid: boolean, tickets: { id?: number; name: string; normalPrice: number; strikePrice: number | null; affiliatePrice: number; stock: number }[]) {
  const existing = await prisma.ticketType.findMany({ where: { eventId } });
  if (!isPaid) {
    // Event gratis: tidak ada penjualan tiket; nonaktifkan semua jenis tiket aktif.
    await prisma.ticketType.updateMany({ where: { eventId, isActive: true }, data: { isActive: false } });
    return;
  }
  const keep = new Set<number>();
  for (const t of tickets) {
    const cur = t.id ? existing.find((e) => e.id === t.id) : undefined;
    if (cur) {
      if (t.stock < cur.allocated + cur.soldCentral) throw new Error(`Stok "${t.name}" minimal ${cur.allocated + cur.soldCentral} (sudah dialokasikan/terjual).`);
      const after = await prisma.ticketType.update({ where: { id: cur.id }, data: { name: t.name, normalPrice: t.normalPrice, strikePrice: t.strikePrice, affiliatePrice: t.affiliatePrice, stock: t.stock, isActive: true } });
      keep.add(cur.id);
      await audit(admin, "TICKET_TYPE_UPDATED", "ticket", cur.id, cur, after);
    } else {
      const c = await prisma.ticketType.create({ data: { eventId, name: t.name, normalPrice: t.normalPrice, strikePrice: t.strikePrice, affiliatePrice: t.affiliatePrice, stock: t.stock } });
      keep.add(c.id);
      await audit(admin, "TICKET_TYPE_CREATED", "ticket", c.id, null, c);
    }
  }
  for (const e of existing.filter((x) => x.isActive && !keep.has(x.id))) {
    const used = e.allocated > 0 || e.soldCentral > 0 || (await prisma.order.count({ where: { ticketTypeId: e.id } })) > 0 || (await prisma.ticketQuota.count({ where: { ticketTypeId: e.id } })) > 0;
    if (used) await prisma.ticketType.update({ where: { id: e.id }, data: { isActive: false } });
    else await prisma.ticketType.delete({ where: { id: e.id } });
    await audit(admin, used ? "TICKET_TYPE_DEACTIVATED" : "TICKET_TYPE_DELETED", "ticket", e.id, e, null);
  }
}

/** EVENT-003: hanya event DRAFT yang boleh dihapus. */
export async function deleteEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "delete");
    const id = toInt(fd.get("id"));
    const ev = await prisma.event.findUniqueOrThrow({ where: { id }, include: { _count: { select: { participants: true, ticketTypes: true } } } });
    if (ev.status !== "DRAFT") throw new Error("Hanya event berstatus Draft yang dapat dihapus.");
    if (ev._count.participants > 0) throw new Error("Event sudah memiliki peserta.");
    const orders = await prisma.order.count({ where: { ticketType: { eventId: id } } });
    if (orders > 0) throw new Error("Event sudah memiliki transaksi tiket.");
    await prisma.event.delete({ where: { id } });
    await audit(admin, "EVENT_DELETED", "event", id, ev, null);
  } catch (e) {
    return fail(e);
  }
  redirect("/admin/events");
}

/** EVENT-004: publish / selesai / batal / kembali draft. */
export async function setEventStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const status = str(fd.get("status")) as EventStatus;
    if (!Object.values(EventStatus).includes(status)) throw new Error("Status tidak valid.");
    const before = await prisma.event.findUniqueOrThrow({ where: { id } });
    const after = await prisma.event.update({
      where: { id },
      data: { status, ...(status === "PUBLISHED" && !before.publishedAt ? { publishedAt: new Date() } : {}) },
    });
    await audit(admin, status === "PUBLISHED" ? "EVENT_PUBLISHED" : `EVENT_${status}`, "event", id, { status: before.status }, { status });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** EVENT-008: kehadiran peserta. */
export async function setParticipantStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const status = str(fd.get("status"));
    if (!["REGISTERED", "ATTENDED", "CANCELLED"].includes(status)) throw new Error("Status tidak valid.");
    const before = await prisma.eventParticipant.findUniqueOrThrow({ where: { id } });
    await prisma.eventParticipant.update({ where: { id }, data: { status } });
    await catatHadirManual(id, status); // jam hadir: diisi saat Hadir manual, dikosongkan bila dibatalkan
    await audit(admin, "PARTICIPANT_STATUS", "event", before.eventId, { participant: id, status: before.status }, { participant: id, status });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Hapus peserta dari daftar event (mis. data dobel / salah input). Order & tiket yang sudah dibayar tidak ikut berubah. */
export async function deleteParticipant(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "delete");
    const id = toInt(fd.get("id"));
    const before = await prisma.eventParticipant.findUniqueOrThrow({ where: { id } });
    await prisma.eventParticipant.delete({ where: { id } });
    await audit(admin, "PARTICIPANT_DELETED", "event", before.eventId, before, null);
    return { ok: true, message: `Peserta "${before.name}" dihapus.` };
  } catch (e) {
    return fail(e);
  }
}

/** Tambah peserta manual (mis. undangan / event gratis). */
export async function addParticipant(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const eventId = toInt(fd.get("eventId"));
    const name = str(fd.get("name"));
    const wa = normalizeWa(str(fd.get("whatsapp")));
    if (name.length < 2) throw new Error("Nama wajib diisi.");
    if (wa.length < 10) throw new Error("Nomor WhatsApp tidak valid.");
    const ev = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    if (ev.capacity > 0) {
      const count = await prisma.eventParticipant.count({ where: { eventId, status: { not: "CANCELLED" } } });
      if (count >= ev.capacity) throw new Error("Kapasitas event sudah penuh.");
    }
    const p = await prisma.eventParticipant.create({ data: { eventId, name, whatsapp: wa, email: optStr(fd.get("email")) } });
    await audit(admin, "PARTICIPANT_ADDED", "event", eventId, null, p);
    return { ok: true, message: "Peserta ditambahkan." };
  } catch (e) {
    return fail(e);
  }
}

/** Event yang dicek: sedang berlangsung atau mulai dalam 7 hari ke depan. */
export type UpcomingCheck = { name: string; ok: boolean; warn?: boolean; text: string };
export type UpcomingEvent = {
  id: number; name: string; startAt: string; location: string | null; isPaid: boolean;
  sisa: string; berlangsung: boolean; peserta: number; capacity: number; hadir: number; menungguBayar: number;
  checks: UpcomingCheck[];
};
export type UpcomingReport = { ok: true; events: UpcomingEvent[]; notified: number } | { ok: false; error: string };

/**
 * Cek event mendekati tanggal: daftar event ≤ 7 hari (atau sedang berlangsung) beserta cek kesiapan,
 * sekaligus membuat notifikasi admin untuk event ≤ 3 hari (dedupe 24 jam).
 */
export async function upcomingEventsReport(): Promise<UpcomingReport> {
  try {
    await requireAction("event", "view");
    const now = new Date();
    const events = await prisma.event.findMany({
      where: {
        status: "PUBLISHED",
        OR: [
          { startAt: { gte: now, lte: new Date(now.getTime() + 7 * 86400_000) } },
          { startAt: { lte: now }, endAt: { gte: now } }, // sedang berlangsung
        ],
      },
      orderBy: { startAt: "asc" },
      include: { _count: { select: { participants: { where: { status: { not: "CANCELLED" } } } } } },
    });
    const ids = events.map((e) => e.id);
    const [hadir, pending, checkin] = await Promise.all([
      prisma.eventParticipant.groupBy({ by: ["eventId"], where: { eventId: { in: ids }, status: "ATTENDED" }, _count: true }),
      prisma.order.findMany({ where: { type: "TICKET", status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] }, ticketType: { eventId: { in: ids } } }, select: { ticketType: { select: { eventId: true } } } }),
      ids.length ? prisma.$queryRawUnsafe<{ id: number; checkinToken: string | null; checkinMode: string | null }[]>(`SELECT id, checkinToken, checkinMode FROM events WHERE id IN (${ids.map(() => "?").join(",")})`, ...ids) : Promise.resolve([]),
    ]);

    const hariWib = (d: Date) => Math.floor((d.getTime() + 7 * 3600_000) / 86400_000);
    let notified = 0;
    const out: UpcomingEvent[] = [];
    for (const ev of events) {
      const berlangsung = ev.startAt <= now;
      const selisih = hariWib(ev.startAt) - hariWib(now);
      const sisa = berlangsung ? "Sedang berlangsung" : selisih <= 0 ? "Hari ini" : selisih === 1 ? "Besok" : `${selisih} hari lagi`;
      const peserta = ev._count.participants;
      const ci = checkin.find((c) => c.id === ev.id);
      const menungguBayar = pending.filter((o) => o.ticketType?.eventId === ev.id).length;
      const penuh = ev.capacity > 0 ? peserta / ev.capacity : 0;
      const checks: UpcomingCheck[] = [
        { name: "Peserta", ok: peserta > 0, text: peserta > 0 ? `${peserta}${ev.capacity ? ` dari ${ev.capacity}` : ""} peserta terdaftar` : "Belum ada peserta terdaftar" },
        ...(ev.capacity > 0 ? [{ name: "Kapasitas", ok: penuh < 1, warn: penuh >= 0.9, text: penuh >= 1 ? "Kuota penuh" : penuh >= 0.9 ? `Hampir penuh (${Math.round(penuh * 100)}%)` : `Sisa ${ev.capacity - peserta} kursi` }] : []),
        { name: "Lokasi", ok: Boolean(ev.location?.trim()), text: ev.location?.trim() ? ev.location : "Lokasi belum diisi" },
        { name: "Grup WhatsApp", ok: Boolean(ev.groupUrl?.trim()), text: ev.groupUrl?.trim() ? "Link grup peserta sudah diisi" : "Link grup WhatsApp peserta belum diisi" },
        { name: "Absensi QR", ok: Boolean(ci?.checkinToken) && ci?.checkinMode !== "closed", text: !ci?.checkinToken ? "QR absensi belum dibuat (buka detail event)" : ci.checkinMode === "closed" ? "Absensi sedang ditutup" : ci.checkinMode === "open" ? "Absensi dibuka" : "Absensi otomatis dibuka 2 jam sebelum mulai" },
        ...(ev.isPaid ? [{ name: "Pembayaran", ok: menungguBayar === 0, warn: menungguBayar > 0, text: menungguBayar ? `${menungguBayar} pesanan menunggu pembayaran / verifikasi` : "Tidak ada pembayaran tertunda" }] : []),
      ];
      out.push({
        id: ev.id, name: ev.name, startAt: ev.startAt.toISOString(), location: ev.location, isPaid: ev.isPaid,
        sisa, berlangsung, peserta, capacity: ev.capacity, hadir: hadir.find((h) => h.eventId === ev.id)?._count ?? 0, menungguBayar, checks,
      });

      // Notifikasi admin untuk event ≤ 3 hari (sekali per 24 jam per event).
      if (!berlangsung && ev.startAt.getTime() - now.getTime() <= 3 * 86400_000) {
        const link = `/admin/events/${ev.id}`;
        const exists = await prisma.notification.findFirst({ where: { type: "EVENT_SOON", link, createdAt: { gte: new Date(now.getTime() - 86400_000) } } });
        if (!exists) {
          await notify("EVENT_SOON", "Event segera berlangsung", `${ev.name} akan berlangsung ${sisa.toLowerCase()}.`, link);
          notified++;
        }
      }
    }
    return { ok: true, events: out, notified };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal memeriksa event." };
  }
}

/** Absensi QR: ubah mode (otomatis / buka / tutup). */
export async function setCheckinModeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const mode = str(fd.get("mode")) as CheckinMode;
    if (!["auto", "open", "closed"].includes(mode)) throw new Error("Mode tidak valid.");
    await setModeCheckin(id, mode);
    await audit(admin, "CHECKIN_MODE", "event", id, null, { mode });
    revalidatePath(`/admin/events/${id}`);
    return { ok: true, message: "Pengaturan absensi disimpan." };
  } catch (e) {
    return fail(e);
  }
}

/** Absensi QR: buat kode baru, QR lama langsung tidak berlaku. */
export async function regenerateCheckinAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    await gantiTokenCheckin(id);
    await audit(admin, "CHECKIN_TOKEN_RESET", "event", id, null, null);
    revalidatePath(`/admin/events/${id}`);
    return { ok: true, message: "QR absensi baru dibuat. Cetak ulang QR-nya." };
  } catch (e) {
    return fail(e);
  }
}

const segarkanPanitia = (id: number) => {
  revalidatePath(`/admin/events/${id}`);
  revalidatePath("/member/events", "layout");
};

/** Pusat menunjuk member sebagai panitia event. Isian: "Nama (KODE)" dari daftar pilihan, atau kodenya saja. */
export async function addCommitteeByAdmin(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const isian = str(fd.get("member"));
    const code = (isian.match(/\(([^()]+)\)\s*$/)?.[1] ?? isian).trim().toUpperCase();
    if (!(await prisma.event.findUnique({ where: { id }, select: { id: true } }))) throw new Error("Event tidak ditemukan.");
    const member = code ? await prisma.affiliate.findFirst({ where: { code, status: "APPROVED" }, select: { id: true, name: true } }) : null;
    if (!member) throw new Error("Member tidak ditemukan. Pilih dari daftar atau ketik kode membernya.");
    if (await prisma.eventProposal.count({ where: { eventId: id, status: "APPROVED", affiliateId: member.id } })) throw new Error(`${member.name} adalah pengaju event ini, sudah otomatis menjadi panitia.`);
    const current = await anggotaPanitia(id);
    if (current.some((m) => m.affiliateId === member.id)) throw new Error(`${member.name} sudah menjadi panitia.`);
    if (current.length >= MAX_ANGGOTA) throw new Error(`Panitia maksimal ${MAX_ANGGOTA} orang per event.`);
    await tambahAnggota(id, member.id);
    await audit(admin, "COMMITTEE_MEMBER_ADDED", "event", id, null, { member: member.id });
    segarkanPanitia(id);
    return { ok: true, message: `${member.name} ditambahkan sebagai panitia.` };
  } catch (e) {
    return fail(e);
  }
}

export async function removeCommitteeByAdmin(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const memberId = toInt(fd.get("memberId"));
    await hapusAnggota(id, memberId);
    await audit(admin, "COMMITTEE_MEMBER_REMOVED", "event", id, null, { member: memberId });
    segarkanPanitia(id);
    return { ok: true, message: "Panitia dihapus dari event ini." };
  } catch (e) {
    return fail(e);
  }
}
