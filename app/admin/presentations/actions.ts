"use server";

import { prisma, type Tx } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { fail, type ActionState } from "@/lib/action";
import { fromLocalInput, fmtDateTime } from "@/lib/format";
import { normalizeWa, optStr, str, toInt } from "@/lib/utils";
import { BOOKING_RESULT_LABEL, BOOKING_STATUS_LABEL, SEAT_STATUSES } from "@/lib/services/bp";

/** BP-001/002/003 */
export async function saveSchedule(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const id = toInt(fd.get("id"));
    const admin = await requireAction("bp", id ? "update" : "create");
    const title = str(fd.get("title"));
    const startAt = fromLocalInput(str(fd.get("startAt")));
    const capacity = toInt(fd.get("capacity"));
    const officer = str(fd.get("officer"));
    const isOnline = fd.get("isOnline") === "on";
    if (title.length < 3) throw new Error("Judul minimal 3 karakter.");
    if (!startAt) throw new Error("Tanggal & jam wajib diisi.");
    if (capacity < 1) throw new Error("Kuota minimal 1 peserta.");
    if (!officer) throw new Error("Petugas wajib diisi.");
    const data = {
      title, startAt, capacity, officer, isOnline,
      location: optStr(fd.get("location")),
      meetingUrl: isOnline ? optStr(fd.get("meetingUrl")) : null,
    };
    if (id) {
      const before = await prisma.bpSchedule.findUniqueOrThrow({ where: { id } });
      const used = await prisma.bpBooking.count({ where: { scheduleId: id, status: { in: SEAT_STATUSES } } });
      if (capacity < used) throw new Error(`Kuota tidak boleh kurang dari peserta aktif (${used}).`);
      const after = await prisma.bpSchedule.update({ where: { id }, data });
      await audit(admin, "BP_SCHEDULE_UPDATED", "bp", id, before, after);
    } else {
      const s = await prisma.bpSchedule.create({ data });
      await audit(admin, "BP_SCHEDULE_CREATED", "bp", s.id, null, s);
      await notify("BP_NEW", "Jadwal presentation baru", `${s.title} — ${fmtDateTime(s.startAt)} WIB (petugas ${s.officer}).`, `/admin/presentations/${s.id}`);
    }
    return { ok: true, message: "Jadwal tersimpan." };
  } catch (e) {
    return fail(e);
  }
}

export async function setScheduleStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("bp", "update");
    const id = toInt(fd.get("id"));
    const status = str(fd.get("status"));
    if (!["SCHEDULED", "DONE", "CANCELLED"].includes(status)) throw new Error("Status tidak valid.");
    const before = await prisma.bpSchedule.findUniqueOrThrow({ where: { id } });
    await prisma.bpSchedule.update({ where: { id }, data: { status } });
    await audit(admin, `BP_SCHEDULE_${status}`, "bp", id, { status: before.status }, { status });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

async function assertSeat(tx: Tx, scheduleId: number) {
  await tx.$queryRaw`SELECT id FROM bp_schedules WHERE id = ${scheduleId} FOR UPDATE`;
  const s = await tx.bpSchedule.findUniqueOrThrow({ where: { id: scheduleId } });
  if (s.status !== "SCHEDULED") throw new Error("Jadwal tidak menerima peserta (sudah selesai/dibatalkan).");
  const used = await tx.bpBooking.count({ where: { scheduleId, status: { in: SEAT_STATUSES } } });
  if (used >= s.capacity) throw new Error("Kuota jadwal sudah penuh.");
  return s;
}

/** BP-004: catat peserta. */
export async function addBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("bp", "create");
    const scheduleId = toInt(fd.get("scheduleId"));
    const name = str(fd.get("name"));
    const wa = normalizeWa(str(fd.get("whatsapp")));
    if (name.length < 2) throw new Error("Nama wajib diisi.");
    if (wa.length < 10 || wa.length > 15) throw new Error("Nomor WhatsApp tidak valid.");
    let affiliateId = toInt(fd.get("affiliateId")) || null;
    let leadId: number | null = null;
    if (fd.get("linkLead") === "on") {
      const lead = await prisma.lead.findFirst({ where: { whatsapp: wa }, orderBy: { createdAt: "desc" } });
      if (lead) {
        leadId = lead.id;
        affiliateId = affiliateId ?? lead.affiliateId;
      }
    }
    const booking = await prisma.$transaction(async (tx) => {
      await assertSeat(tx, scheduleId);
      const dup = await tx.bpBooking.findFirst({ where: { scheduleId, whatsapp: wa, status: { in: SEAT_STATUSES } } });
      if (dup) throw new Error("Peserta dengan nomor ini sudah terdaftar di jadwal ini.");
      const b = await tx.bpBooking.create({
        data: { scheduleId, name, whatsapp: wa, email: optStr(fd.get("email")), affiliateId, leadId },
      });
      if (leadId) await tx.leadActivity.create({ data: { leadId, type: "NOTE", note: `Didaftarkan ke Business Presentation (jadwal #${scheduleId}).`, actorName: admin.name } });
      return b;
    });
    await audit(admin, "BP_BOOKING_ADDED", "bp", scheduleId, null, booking);
    return { ok: true, message: leadId ? "Peserta ditambahkan & terhubung ke lead." : "Peserta ditambahkan." };
  } catch (e) {
    return fail(e);
  }
}

/** BP-005/006: konfirmasi / hadir / tidak hadir / batal. */
export async function setBookingStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("bp", "update");
    const id = toInt(fd.get("id"));
    const status = str(fd.get("status"));
    if (!(status in BOOKING_STATUS_LABEL) || status === "RESCHEDULED") throw new Error("Status tidak valid.");
    const before = await prisma.bpBooking.findUniqueOrThrow({ where: { id } });
    if (before.status === "RESCHEDULED") throw new Error("Booking ini sudah dipindahkan ke jadwal lain.");
    await prisma.$transaction(async (tx) => {
      // Mengaktifkan kembali booking batal/no-show harus mengecek kuota.
      if (SEAT_STATUSES.includes(status) && !SEAT_STATUSES.includes(before.status)) await assertSeat(tx, before.scheduleId);
      await tx.bpBooking.update({ where: { id }, data: { status } });
    });
    await audit(admin, "BP_BOOKING_STATUS", "bp", before.scheduleId, { booking: id, status: before.status }, { booking: id, status });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** BP-007/009: hasil presentasi & catatan follow-up. */
export async function saveBookingResult(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("bp", "update");
    const id = toInt(fd.get("id"));
    const result = optStr(fd.get("result"));
    if (result && !(result in BOOKING_RESULT_LABEL)) throw new Error("Hasil tidak valid.");
    const note = optStr(fd.get("followUpNote"));
    const before = await prisma.bpBooking.findUniqueOrThrow({ where: { id } });
    await prisma.bpBooking.update({ where: { id }, data: { result, followUpNote: note } });
    if (before.leadId && (result !== before.result || note !== before.followUpNote)) {
      await prisma.leadActivity.create({
        data: { leadId: before.leadId, type: "NOTE", note: `Hasil Business Presentation: ${result ? BOOKING_RESULT_LABEL[result] : "-"}${note ? ` — ${note}` : ""}`, actorName: admin.name },
      });
    }
    await audit(admin, "BP_BOOKING_RESULT", "bp", before.scheduleId, { booking: id, result: before.result, note: before.followUpNote }, { booking: id, result, note });
    return { ok: true, message: "Hasil tersimpan." };
  } catch (e) {
    return fail(e);
  }
}

/** BP-008: jadwalkan ulang ke jadwal lain. */
export async function rescheduleBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("bp", "update");
    const id = toInt(fd.get("id"));
    const target = toInt(fd.get("targetScheduleId"));
    const before = await prisma.bpBooking.findUniqueOrThrow({ where: { id } });
    if (before.status === "RESCHEDULED") throw new Error("Booking sudah dipindahkan.");
    if (target === before.scheduleId) throw new Error("Pilih jadwal yang berbeda.");
    const moved = await prisma.$transaction(async (tx) => {
      await assertSeat(tx, target);
      await tx.bpBooking.update({ where: { id }, data: { status: "RESCHEDULED", followUpNote: [before.followUpNote, `Dipindahkan ke jadwal #${target}`].filter(Boolean).join("\n") } });
      return tx.bpBooking.create({
        data: {
          scheduleId: target, name: before.name, whatsapp: before.whatsapp, email: before.email,
          affiliateId: before.affiliateId, leadId: before.leadId, status: "BOOKED",
          followUpNote: `Dijadwalkan ulang dari jadwal #${before.scheduleId}`,
        },
      });
    });
    await audit(admin, "BP_BOOKING_RESCHEDULED", "bp", before.scheduleId, { booking: id, scheduleId: before.scheduleId }, { booking: moved.id, scheduleId: target });
    return { ok: true, message: "Peserta dipindahkan ke jadwal baru." };
  } catch (e) {
    return fail(e);
  }
}
