"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { isVideoUrl } from "@/lib/services/onboarding";
import { VIDEO_DIR, VIDEO_URL_PREFIX, isUploadedVideoUrl } from "@/lib/video-storage";
import { optStr, str, toInt } from "@/lib/utils";

function read(fd: FormData) {
  const title = str(fd.get("title"));
  const url = str(fd.get("url"));
  if (title.length < 3) throw new Error("Judul minimal 3 karakter.");
  if (title.length > 150) throw new Error("Judul maksimal 150 karakter.");
  if (!isVideoUrl(url) || url.length > 500) throw new Error("Isi link video (http/https) atau upload file video.");
  return { title, url, description: optStr(fd.get("description"))?.slice(0, 500) ?? null };
}

/** Hapus file upload dari disk bila tidak lagi dipakai video mana pun. */
async function cleanupFile(url: string | null | undefined) {
  if (!url || !isUploadedVideoUrl(url)) return;
  if ((await prisma.affiliateVideo.count({ where: { url } })) + (await prisma.lesson.count({ where: { url } }))) return;
  await unlink(path.join(VIDEO_DIR, url.slice(VIDEO_URL_PREFIX.length))).catch(() => {});
}

function done(message: string): ActionState {
  revalidatePath("/admin/affiliate-videos");
  revalidatePath("/affiliate");
  return { ok: true, message };
}

export async function createVideo(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const data = read(fd);
    const last = await prisma.affiliateVideo.aggregate({ _max: { sortOrder: true } });
    const v = await prisma.affiliateVideo.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? 0) + 1, isActive: fd.get("isActive") === "on" } });
    await audit(actor, "AFFILIATE_VIDEO_CREATED", "affiliate", v.id, null, v);
    return done("Video ditambahkan.");
  } catch (e) { return fail(e); }
}

export async function updateVideo(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const data = read(fd);
    const before = await prisma.affiliateVideo.findUniqueOrThrow({ where: { id } });
    const after = await prisma.affiliateVideo.update({ where: { id }, data: { ...data, isActive: fd.get("isActive") === "on" } });
    await cleanupFile(before.url !== after.url ? before.url : null);
    await audit(actor, "AFFILIATE_VIDEO_UPDATED", "affiliate", id, before, after);
    return done("Video disimpan.");
  } catch (e) { return fail(e); }
}

export async function deleteVideo(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "delete");
    const id = toInt(fd.get("id"));
    const before = await prisma.affiliateVideo.findUniqueOrThrow({ where: { id } });
    await prisma.affiliateVideo.delete({ where: { id } }); // progres ikut terhapus (cascade)
    await cleanupFile(before.url);
    await audit(actor, "AFFILIATE_VIDEO_DELETED", "affiliate", id, before, null);
    return done("Video dihapus.");
  } catch (e) { return fail(e); }
}

/** Geser urutan: tukar sortOrder dengan tetangga. */
export async function moveVideo(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const dir = str(fd.get("dir")) === "up" ? -1 : 1;
    const all = await prisma.affiliateVideo.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true } });
    const i = all.findIndex((v) => v.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= all.length) return { ok: true };
    const order = all.map((v) => v.id);
    [order[i], order[j]] = [order[j], order[i]];
    // Tulis ulang urutan 1..n agar tidak ada sortOrder kembar.
    await prisma.$transaction(order.map((vid, k) => prisma.affiliateVideo.update({ where: { id: vid }, data: { sortOrder: k + 1 } })));
    await audit(actor, "AFFILIATE_VIDEO_REORDERED", "affiliate", id, null, { dir: dir < 0 ? "up" : "down" });
    return done("Urutan diperbarui.");
  } catch (e) { return fail(e); }
}
