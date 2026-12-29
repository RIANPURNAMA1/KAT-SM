"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fail, type ActionState } from "@/lib/action";
import { notify } from "@/lib/notify";
import { fromLocalInput } from "@/lib/format";
import { str, toInt } from "@/lib/utils";
import { OPEN_PROPOSAL_STATUSES, PROPOSAL_CATEGORY } from "@/lib/services/event-proposal";
import { aksesPanitia, anggotaPanitia, hapusAnggota, kodeDariPilihan, MAX_ANGGOTA, tambahAnggota } from "@/lib/services/event-proposer";
import { catatHadirManual, gantiTokenCheckin, setModeCheckin, type CheckinMode } from "@/lib/services/checkin";
import { audit } from "@/lib/audit";

/** Member mengajukan event seminar. Satu pengajuan yang menunggu pada satu waktu. */
export async function submitEventProposal(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const t = await getTranslations("panitia");
    const aff = await getCurrentAffiliate();
    if (!aff || aff.status !== "APPROVED") throw new Error(t("errors.notApproved"));

    const name = str(fd.get("name"));
    const slug = str(fd.get("slug"));
    const startAt = fromLocalInput(str(fd.get("startAt")));
    const endAt = fromLocalInput(str(fd.get("endAt")));
    const province = str(fd.get("province"));
    const regency = str(fd.get("regency"));
    const address = str(fd.get("address"));
    const speaker = str(fd.get("speaker")).replace(/\s+/g, " ").trim();
    const capacity = toInt(fd.get("capacity"));
    if (name.length < 3 || name.length > 200) throw new Error(t("errors.name"));
    if (slug.length > 200) throw new Error(t("errors.slug"));
    if (speaker.length < 3 || speaker.length > 150) throw new Error(t("errors.speaker"));
    if (!startAt) throw new Error(t("errors.start"));
    if (startAt < new Date()) throw new Error(t("errors.past"));
    if (endAt && endAt < startAt) throw new Error(t("errors.end"));
    if (!province || !regency) throw new Error(t("errors.region"));
    if (address.length < 5 || address.length > 200) throw new Error(t("errors.address"));
    // Event hanya punya satu kolom lokasi: alamat, kabupaten/kota, provinsi.
    const location = `${address.replace(/\s+/g, " ")}, ${regency}, ${province}`.slice(0, 300);
    if (capacity < 1 || capacity > 1_000_000) throw new Error(t("errors.capacity"));
    if (await prisma.eventProposal.count({ where: { affiliateId: aff.id, status: { in: OPEN_PROPOSAL_STATUSES } } })) throw new Error(t("errors.pending"));

    await prisma.eventProposal.create({
      data: { affiliateId: aff.id, name, slug: slug || null, category: PROPOSAL_CATEGORY, startAt, endAt, location, speaker, capacity },
    });
    await notify("EVENT_PROPOSAL", "Pengajuan event baru", `${aff.name} mengajukan event "${name}".`.slice(0, 500), "/admin/events/pengajuan");
    revalidatePath("/member/events/pengajuan");
    revalidatePath("/admin/events/pengajuan");
    return { ok: true, message: t("form.sent") };
  } catch (e) {
    return fail(e);
  }
}

/** Semua aksi panitia lewat sini. ownerOnly: hanya pengaju event, bukan anggota tambahan. */
async function panitia(eventId: number, ownerOnly = false) {
  const akses = await aksesPanitia(eventId);
  if (!akses || (ownerOnly && !akses.owner)) throw new Error((await getTranslations("panitia"))("errors.notApproved"));
  return akses.aff;
}
const segarkan = (eventId: number) => {
  revalidatePath(`/member/events/${eventId}/peserta`);
  revalidatePath(`/admin/events/${eventId}`, "layout");
};

/** Absen manual: tandai Hadir, atau Reset kembali ke Terdaftar. Pembatalan peserta tetap wewenang admin. */
export async function setProposerAttendance(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const eventId = toInt(fd.get("eventId"));
    const id = toInt(fd.get("id"));
    const status = str(fd.get("status"));
    const aff = await panitia(eventId);
    if (status !== "ATTENDED" && status !== "REGISTERED") throw new Error("Status tidak valid.");
    // Peserta harus milik event ini; yang sudah dibatalkan tidak bisa dihidupkan lagi dari sini.
    const changed = await prisma.eventParticipant.updateMany({ where: { id, eventId, status: { not: "CANCELLED" } }, data: { status } });
    if (!changed.count) throw new Error((await getTranslations("panitia"))("participants.notFound"));
    await catatHadirManual(id, status, "PANITIA");
    await audit(null, "PARTICIPANT_STATUS_BY_PROPOSER", "event", eventId, null, { participant: id, status, affiliateId: aff.id });
    segarkan(eventId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setProposerCheckinMode(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const eventId = toInt(fd.get("eventId"));
    const mode = str(fd.get("mode")) as CheckinMode;
    const aff = await panitia(eventId, true);
    if (!["auto", "open", "closed"].includes(mode)) throw new Error("Pilihan tidak valid.");
    await setModeCheckin(eventId, mode);
    await audit(null, "CHECKIN_MODE_BY_PROPOSER", "event", eventId, null, { mode, affiliateId: aff.id });
    segarkan(eventId);
    return { ok: true, message: (await getTranslations("panitia"))("checkin.saved") };
  } catch (e) {
    return fail(e);
  }
}

export async function regenerateProposerCheckin(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const eventId = toInt(fd.get("eventId"));
    const aff = await panitia(eventId, true);
    await gantiTokenCheckin(eventId);
    await audit(null, "CHECKIN_QR_BY_PROPOSER", "event", eventId, null, { affiliateId: aff.id });
    segarkan(eventId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Pengaju menambahkan member lain sebagai panitia lewat pencarian nama / kode. Member itu mendapat notifikasi lonceng (lihat member-notif). */
export async function addCommitteeMember(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const eventId = toInt(fd.get("eventId"));
    const code = kodeDariPilihan(str(fd.get("member")));
    const aff = await panitia(eventId, true);
    const t = await getTranslations("panitia.committee");
    const member = code ? await prisma.affiliate.findFirst({ where: { code, status: "APPROVED" }, select: { id: true, name: true } }) : null;
    if (!member) throw new Error(t("notFound"));
    if (member.id === aff.id) throw new Error(t("self"));
    const current = await anggotaPanitia(eventId);
    if (current.some((m) => m.affiliateId === member.id)) throw new Error(t("exists", { name: member.name }));
    if (current.length >= MAX_ANGGOTA) throw new Error(t("full", { max: MAX_ANGGOTA }));
    await tambahAnggota(eventId, member.id);
    await audit(null, "COMMITTEE_MEMBER_ADDED", "event", eventId, null, { member: member.id, affiliateId: aff.id });
    segarkan(eventId);
    return { ok: true, message: t("added", { name: member.name }) };
  } catch (e) {
    return fail(e);
  }
}

export async function removeCommitteeMember(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const eventId = toInt(fd.get("eventId"));
    const memberId = toInt(fd.get("memberId"));
    const aff = await panitia(eventId, true);
    await hapusAnggota(eventId, memberId);
    await audit(null, "COMMITTEE_MEMBER_REMOVED", "event", eventId, null, { member: memberId, affiliateId: aff.id });
    segarkan(eventId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
