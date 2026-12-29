"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { DEFAULT_EVENT_BANNER } from "@/lib/event-banner";
import { uniqueSlug } from "@/lib/services/event";
import { OPEN_PROPOSAL_STATUSES } from "@/lib/services/event-proposal";
import { rapikanPembicara, SPEAKER_SETTING } from "@/lib/services/event-speaker";
import { str, toInt } from "@/lib/utils";

const SUDAH = "Pengajuan sudah diproses. Muat ulang halaman.";

/** Konfirmasi admin: baru saat disetujui pengajuan masuk ke daftar Event, sebagai DRAFT. */
export async function approveProposal(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "create");
    const id = toInt(fd.get("id"));
    const p = await prisma.eventProposal.findUniqueOrThrow({ where: { id } });
    const slug = await uniqueSlug("event", p.slug || p.name);
    const event = await prisma.$transaction(async (tx) => {
      // Klaim dulu pengajuannya: klik ganda / dua admin tidak membuat dua event.
      const claimed = await tx.eventProposal.updateMany({ where: { id, status: { in: OPEN_PROPOSAL_STATUSES } }, data: { status: "APPROVED", reviewNote: null, reviewedBy: admin.name, reviewedAt: new Date() } });
      if (!claimed.count) throw new Error(SUDAH);
      const ev = await tx.event.create({
        data: { name: p.name, slug, category: p.category, startAt: p.startAt, endAt: p.endAt, location: p.location, description: p.speaker ? `Pembicara: ${p.speaker}` : null, capacity: p.capacity, bannerUrl: DEFAULT_EVENT_BANNER, status: "DRAFT" },
      });
      await tx.eventProposal.update({ where: { id }, data: { eventId: ev.id } });
      return ev;
    });
    await audit(admin, "EVENT_PROPOSAL_APPROVED", "event", event.id, null, { proposalId: id, affiliateId: p.affiliateId });
    revalidatePath("/admin/events", "layout");
    revalidatePath("/member/events/pengajuan");
    return { ok: true, message: `Event "${event.name}" masuk ke daftar Event sebagai draft. Lengkapi lalu publikasikan.` };
  } catch (e) {
    return fail(e);
  }
}

export async function rejectProposal(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const note = str(fd.get("reason")).slice(0, 500);
    if (!note) throw new Error("Alasan penolakan wajib diisi.");
    const changed = await prisma.eventProposal.updateMany({ where: { id, status: { in: OPEN_PROPOSAL_STATUSES } }, data: { status: "REJECTED", reviewNote: note, reviewedBy: admin.name, reviewedAt: new Date() } });
    if (!changed.count) throw new Error(SUDAH);
    await audit(admin, "EVENT_PROPOSAL_REJECTED", "event", id, null, { note });
    revalidatePath("/admin/events/pengajuan");
    revalidatePath("/member/events/pengajuan");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Ditunda dulu (mis. menunggu kelengkapan). Alasannya tampil ke member. */
export async function holdProposal(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const note = str(fd.get("reason")).slice(0, 500);
    if (!note) throw new Error("Alasan ditahan wajib diisi.");
    const changed = await prisma.eventProposal.updateMany({ where: { id, status: "PENDING" }, data: { status: "ON_HOLD", reviewNote: note, reviewedBy: admin.name, reviewedAt: new Date() } });
    if (!changed.count) throw new Error(SUDAH);
    await audit(admin, "EVENT_PROPOSAL_HELD", "event", id, null, { note });
    revalidatePath("/admin/events", "layout");
    revalidatePath("/member/events/pengajuan");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Daftar pembicara yang muncul di form pengajuan member. */
export async function saveSpeakers(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const names = rapikanPembicara(String(fd.get("speakers") ?? ""));
    const value = names.join("\n");
    await prisma.setting.upsert({ where: { key: SPEAKER_SETTING }, update: { value }, create: { key: SPEAKER_SETTING, value } });
    await audit(admin, "EVENT_SPEAKERS_UPDATED", "setting", SPEAKER_SETTING, null, { jumlah: names.length });
    revalidatePath("/admin/events/pengajuan");
    revalidatePath("/member/events/pengajuan");
    return { ok: true, message: `Daftar pembicara disimpan (${names.length} nama).` };
  } catch (e) {
    return fail(e);
  }
}
