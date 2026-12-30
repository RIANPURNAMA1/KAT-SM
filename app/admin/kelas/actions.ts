"use server";

import { revalidatePath } from "next/cache";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { saveUpload } from "@/lib/upload";
import { isVideoUrl } from "@/lib/services/onboarding";
import { PROGRAM_SM_CLASS } from "@/lib/program-sm-class";
import { FILE_DIR } from "@/lib/course-files";
import { VIDEO_DIR, VIDEO_URL_PREFIX, isUploadedVideoUrl } from "@/lib/video-storage";
import { optStr, str, toInt } from "@/lib/utils";

const done = (message: string, id?: number): ActionState => {
  revalidatePath("/admin/kelas");
  if (id) revalidatePath(`/admin/kelas/${id}`);
  revalidatePath("/member/kelas", "layout");
  revalidatePath("/member/sm-class", "layout");
  return { ok: true, message };
};

/** Hapus file video upload bila tidak dipakai lagi (video onboarding maupun pelajaran). */
async function cleanupFile(url: string | null | undefined) {
  if (!url || !isUploadedVideoUrl(url)) return;
  const used = (await prisma.lesson.count({ where: { url } })) + (await prisma.affiliateVideo.count({ where: { url } }));
  if (used) return;
  await unlink(path.join(VIDEO_DIR, url.slice(VIDEO_URL_PREFIX.length))).catch(() => {});
}

// ---------------------------------------------------------------- Kelas
function readCourse(fd: FormData) {
  const title = str(fd.get("title"));
  if (title.length < 3) throw new Error("Judul kelas minimal 3 karakter.");
  return { title: title.slice(0, 150), description: optStr(fd.get("description"))?.slice(0, 1000) ?? null, badge: optStr(fd.get("badge"))?.slice(0, 60) ?? null, isActive: fd.get("isActive") === "on", requireSequence: fd.get("requireSequence") === "on" };
}

export async function createCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const data = readCourse(fd);
    const coverUrl = await saveUpload(fd.get("cover"), "banners");
    const last = await prisma.course.aggregate({ _max: { sortOrder: true } });
    const c = await prisma.course.create({ data: { ...data, coverUrl, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    await audit(actor, "COURSE_CREATED", "affiliate", c.id, null, c);
    return done("Kelas dibuat.");
  } catch (e) { return fail(e); }
}

/** Tambahkan lima program bawaan SM-Class; yang judulnya sudah ada dilewati. */
export async function createProgramSmClass(_: ActionState): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const ada = new Set((await prisma.course.findMany({ select: { title: true } })).map((c) => c.title.trim().toLowerCase()));
    const baru = PROGRAM_SM_CLASS.filter((p) => !ada.has(p.title.toLowerCase()));
    if (!baru.length) return { ok: true, message: "Semua program SM-Class sudah ada." };
    const last = (await prisma.course.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0;
    await prisma.course.createMany({ data: baru.map((p, i) => ({ ...p, sortOrder: last + i + 1 })) });
    await audit(actor, "COURSE_CREATED", "affiliate", null, null, { program: baru.map((p) => p.title) });
    return done(`${baru.length} program SM-Class ditambahkan.`);
  } catch (e) { return fail(e); }
}

export async function updateCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const data = readCourse(fd);
    const cover = await saveUpload(fd.get("cover"), "banners");
    const removeCover = fd.get("removeCover") === "1";
    const before = await prisma.course.findUniqueOrThrow({ where: { id } });
    const after = await prisma.course.update({ where: { id }, data: { ...data, ...(cover ? { coverUrl: cover } : removeCover ? { coverUrl: null } : {}) } });
    await audit(actor, "COURSE_UPDATED", "affiliate", id, before, after);
    return done("Kelas disimpan.", id);
  } catch (e) { return fail(e); }
}

export async function deleteCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "delete");
    const id = toInt(fd.get("id"));
    const before = await prisma.course.findUniqueOrThrow({ where: { id }, include: { lessons: { select: { url: true } }, files: { select: { stored: true } } } });
    await prisma.course.delete({ where: { id } }); // pelajaran, berkas & progres ikut terhapus
    for (const l of before.lessons) await cleanupFile(l.url);
    for (const f of before.files) await unlink(path.join(FILE_DIR, f.stored)).catch(() => {});
    await audit(actor, "COURSE_DELETED", "affiliate", id, { title: before.title }, null);
    return done("Kelas dihapus.");
  } catch (e) { return fail(e); }
}

export async function moveCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const dir = str(fd.get("dir")) === "up" ? -1 : 1;
    const all = await prisma.course.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true } });
    const i = all.findIndex((x) => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= all.length) return { ok: true };
    const order = all.map((x) => x.id);
    [order[i], order[j]] = [order[j], order[i]];
    await prisma.$transaction(order.map((cid, k) => prisma.course.update({ where: { id: cid }, data: { sortOrder: k + 1 } })));
    await audit(actor, "COURSE_REORDERED", "affiliate", id, null, { dir });
    return done("Urutan diperbarui.");
  } catch (e) { return fail(e); }
}

// ---------------------------------------------------------------- Pelajaran (video)
function readLesson(fd: FormData) {
  const title = str(fd.get("title"));
  const url = str(fd.get("url"));
  if (title.length < 3) throw new Error("Judul minimal 3 karakter.");
  // Tanpa video = topik kurikulum; tampil ke member sebagai bacaan (bila ada deskripsi) atau "Segera terbit".
  if (url && (!isVideoUrl(url) || url.length > 500)) throw new Error("Link video harus diawali http/https, atau upload file video.");
  const dur = toInt(fd.get("durationMin"));
  return { title: title.slice(0, 150), url, description: optStr(fd.get("description"))?.slice(0, 1000) ?? null, durationMin: dur > 0 ? Math.min(dur, 600) : null, isActive: fd.get("isActive") === "on" };
}

export async function createLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const courseId = toInt(fd.get("courseId"));
    await prisma.course.findUniqueOrThrow({ where: { id: courseId }, select: { id: true } });
    const last = await prisma.lesson.aggregate({ where: { courseId }, _max: { sortOrder: true } });
    const l = await prisma.lesson.create({ data: { ...readLesson(fd), courseId, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    await audit(actor, "LESSON_CREATED", "affiliate", l.id, null, l);
    return done("Materi ditambahkan.", courseId);
  } catch (e) { return fail(e); }
}

export async function updateLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const before = await prisma.lesson.findUniqueOrThrow({ where: { id } });
    const after = await prisma.lesson.update({ where: { id }, data: readLesson(fd) });
    if (before.url !== after.url) await cleanupFile(before.url);
    await audit(actor, "LESSON_UPDATED", "affiliate", id, before, after);
    return done("Materi disimpan.", before.courseId);
  } catch (e) { return fail(e); }
}

export async function deleteLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "delete");
    const id = toInt(fd.get("id"));
    const before = await prisma.lesson.findUniqueOrThrow({ where: { id } });
    await prisma.lesson.delete({ where: { id } });
    await cleanupFile(before.url);
    await audit(actor, "LESSON_DELETED", "affiliate", id, before, null);
    return done("Materi dihapus.", before.courseId);
  } catch (e) { return fail(e); }
}

export async function moveLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const dir = str(fd.get("dir")) === "up" ? -1 : 1;
    const cur = await prisma.lesson.findUniqueOrThrow({ where: { id }, select: { courseId: true } });
    const all = await prisma.lesson.findMany({ where: { courseId: cur.courseId }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true } });
    const i = all.findIndex((x) => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= all.length) return { ok: true };
    const order = all.map((x) => x.id);
    [order[i], order[j]] = [order[j], order[i]];
    await prisma.$transaction(order.map((lid, k) => prisma.lesson.update({ where: { id: lid }, data: { sortOrder: k + 1 } })));
    await audit(actor, "LESSON_REORDERED", "affiliate", id, null, { dir });
    return done("Urutan diperbarui.", cur.courseId);
  } catch (e) { return fail(e); }
}

export async function deleteCourseFile(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "delete");
    const id = toInt(fd.get("id"));
    const f = await prisma.courseFile.findUniqueOrThrow({ where: { id } });
    await prisma.courseFile.delete({ where: { id } });
    await unlink(path.join(FILE_DIR, f.stored)).catch(() => {});
    await audit(actor, "COURSE_FILE_DELETED", "affiliate", id, { name: f.name }, null);
    return done("Berkas dihapus.", f.courseId);
  } catch (e) { return fail(e); }
}
