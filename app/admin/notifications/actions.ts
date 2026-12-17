"use server";

import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { fail, type ActionState } from "@/lib/action";
import { toInt } from "@/lib/utils";
import { notify } from "@/lib/notify";

export async function markRead(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAction("notification", "update");
    await prisma.notification.update({ where: { id: toInt(fd.get("id")) }, data: { isRead: true } });
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function markAllRead(_: ActionState): Promise<ActionState> {
  try {
    await requireAction("notification", "update");
    const r = await prisma.notification.updateMany({ where: { isRead: false }, data: { isRead: true } });
    return { ok: true, message: `${r.count} notifikasi ditandai dibaca.` };
  } catch (e) { return fail(e); }
}

/** Hapus notifikasi yang sudah dibaca dan berumur > 30 hari. */
export async function deleteOld(_: ActionState): Promise<ActionState> {
  try {
    await requireAction("notification", "delete");
    const r = await prisma.notification.deleteMany({ where: { isRead: true, createdAt: { lt: new Date(Date.now() - 30 * 86400_000) } } });
    return {
      ok: true,
      message: r.count
        ? `${r.count} notifikasi lama dihapus.`
        : "Tidak ada yang dihapus. Yang dihapus hanya notifikasi yang sudah dibaca dan berumur lebih dari 30 hari.",
    };
  } catch (e) { return fail(e); }
}

/** Buat pengingat untuk event & presentasi dalam 3 hari ke depan (tanpa duplikat per hari). */
export async function generateReminders(_: ActionState): Promise<ActionState> {
  try {
    await requireAction("notification", "update");
    const now = new Date();
    const soon = new Date(now.getTime() + 3 * 86400_000);
    const today = new Date(now.getTime() - 20 * 3600_000);
    const events = await prisma.event.findMany({ where: { status: "PUBLISHED", startAt: { gte: now, lte: soon } } });
    let n = 0;
    for (const e of events) {
      const link = `/admin/events/${e.id}`;
      const exists = await prisma.notification.findFirst({ where: { type: "EVENT_SOON", link, createdAt: { gte: today } } });
      if (exists) continue;
      const when = e.startAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });
      await notify("EVENT_SOON", "Event mendekati pelaksanaan", `${e.name} dimulai ${when}.`, link);
      n++;
    }
    return { ok: true, message: n ? `${n} pengingat event dibuat.` : "Tidak ada event baru dalam 3 hari ke depan." };
  } catch (e) { return fail(e); }
}
