"use server";

import { revalidatePath } from "next/cache";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { saveUpload } from "@/lib/upload";
import { SM_CLASS_SETTING, isHttpUrl, isVideoUrl } from "@/lib/services/onboarding";
import { siapkanEbookWajib, siapkanMenuSmClass } from "@/lib/program-sm-class";
import { isKind, isLayout } from "@/lib/sm-class-jenis";
import { FILE_DIR } from "@/lib/course-files";
import { VIDEO_DIR, VIDEO_URL_PREFIX, isUploadedVideoUrl } from "@/lib/video-storage";
import { optStr, str, toInt } from "@/lib/utils";

const done = (message: string, id?: number): ActionState => {
  revalidatePath("/admin/kelas");
  if (id) revalidatePath(`/admin/kelas/${id}`);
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
  return { title: title.slice(0, 150), description: optStr(fd.get("description"))?.slice(0, 1000) ?? null, badge: optStr(fd.get("badge"))?.slice(0, 60) ?? null, layout: isLayout(str(fd.get("layout"))) ? str(fd.get("layout")) : "LIST", isActive: fd.get("isActive") === "on", requireSequence: fd.get("requireSequence") === "on", comingSoon: fd.get("comingSoon") === "on" };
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

/** Buka SM-Class untuk member, atau kembalikan ke Coming Soon. */
export async function setSmClassOpen(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const value = str(fd.get("open")) === "1" ? "1" : "0";
    await prisma.setting.upsert({ where: { key: SM_CLASS_SETTING }, update: { value }, create: { key: SM_CLASS_SETTING, value } });
    await audit(actor, "SM_CLASS_VISIBILITY", "affiliate", null, null, { open: value === "1" });
    revalidatePath("/member", "layout");
    return done(value === "1" ? "SM-Class dibuka untuk member." : "SM-Class kembali Coming Soon.");
  } catch (e) { return fail(e); }
}

/** Siapkan kerangka enam menu SM-Class dan panduan sistem; yang sudah ada dilewati. */
export async function createProgramSmClass(_: ActionState): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const dibuat = await siapkanMenuSmClass();
    await siapkanEbookWajib();
    if (!dibuat.length) return { ok: true, message: "Semua menu SM-Class sudah ada." };
    await audit(actor, "COURSE_CREATED", "affiliate", null, null, { menu: dibuat });
    return done(`${dibuat.length} menu SM-Class disiapkan. Semua materinya berstatus Coming Soon sampai diisi dan diterbitkan.`);
  } catch (e) { return fail(e); }
}

/** Siapkan lima e-book wajib baca di menu SM-05 (judul, penulis, sampul). PDF diunggah terpisah. */
export async function createEbookWajib(_: ActionState): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const { dibuat, dilengkapi } = await siapkanEbookWajib();
    if (!dibuat && !dilengkapi) return { ok: true, message: "Lima e-book wajib baca sudah siap." };
    await audit(actor, "COURSE_UPDATED", "affiliate", null, null, { ebookWajib: { dibuat, dilengkapi } });
    return done(`E-book wajib baca disiapkan (${dibuat} dibuat, ${dilengkapi} dilengkapi). Unggah PDF-nya di Kelola Materi menu E-Book Wajib Baca, lalu terbitkan.`);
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

// ---------------------------------------------------------------- Bab / level / kategori
function readSection(fd: FormData) {
  const title = str(fd.get("title"));
  if (title.length < 2) throw new Error("Nama kelompok minimal 2 karakter.");
  return {
    title: title.slice(0, 150), label: optStr(fd.get("label"))?.slice(0, 60) ?? null, subtitle: optStr(fd.get("subtitle"))?.slice(0, 150) ?? null,
    description: optStr(fd.get("description"))?.slice(0, 500) ?? null, plannedCount: Math.min(500, Math.max(0, toInt(fd.get("plannedCount")))), isReference: fd.get("isReference") === "on",
  };
}

export async function createSection(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const courseId = toInt(fd.get("courseId"));
    await prisma.course.findUniqueOrThrow({ where: { id: courseId }, select: { id: true } });
    const last = await prisma.courseSection.aggregate({ where: { courseId }, _max: { sortOrder: true } });
    const s = await prisma.courseSection.create({ data: { ...readSection(fd), courseId, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    await audit(actor, "COURSE_SECTION_CREATED", "affiliate", s.id, null, s);
    return done("Kelompok ditambahkan.", courseId);
  } catch (e) { return fail(e); }
}

export async function updateSection(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const before = await prisma.courseSection.findUniqueOrThrow({ where: { id } });
    const after = await prisma.courseSection.update({ where: { id }, data: readSection(fd) });
    await audit(actor, "COURSE_SECTION_UPDATED", "affiliate", id, before, after);
    return done("Kelompok disimpan.", before.courseId);
  } catch (e) { return fail(e); }
}

export async function deleteSection(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "delete");
    const id = toInt(fd.get("id"));
    const before = await prisma.courseSection.findUniqueOrThrow({ where: { id } });
    await prisma.courseSection.delete({ where: { id } }); // materinya tetap ada, menjadi tanpa kelompok
    await audit(actor, "COURSE_SECTION_DELETED", "affiliate", id, before, null);
    return done("Kelompok dihapus. Materinya dipindah ke Tanpa kelompok.", before.courseId);
  } catch (e) { return fail(e); }
}

export async function moveSection(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const dir = str(fd.get("dir")) === "up" ? -1 : 1;
    const cur = await prisma.courseSection.findUniqueOrThrow({ where: { id }, select: { courseId: true } });
    const order = (await prisma.courseSection.findMany({ where: { courseId: cur.courseId }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true } })).map((x) => x.id);
    const i = order.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return { ok: true };
    [order[i], order[j]] = [order[j], order[i]];
    await prisma.$transaction(order.map((sid, k) => prisma.courseSection.update({ where: { id: sid }, data: { sortOrder: k + 1 } })));
    await audit(actor, "COURSE_SECTION_REORDERED", "affiliate", id, null, { dir });
    return done("Urutan diperbarui.", cur.courseId);
  } catch (e) { return fail(e); }
}

// ---------------------------------------------------------------- Materi
async function readLesson(fd: FormData, courseId: number) {
  const title = str(fd.get("title")), kind = str(fd.get("kind"));
  if (title.length < 3) throw new Error("Judul minimal 3 karakter.");
  if (!isKind(kind)) throw new Error("Pilih jenis materi.");
  const url = kind === "VIDEO" || kind === "LINK" ? str(fd.get("url")) : "";
  if (url.length > 500) throw new Error("Link terlalu panjang (maksimal 500 karakter).");
  if (url && !(kind === "VIDEO" ? isVideoUrl(url) : isHttpUrl(url))) throw new Error("Link harus diawali http:// atau https://.");
  const body = kind === "ARTICLE" ? optStr(fd.get("body")) : null;
  if (body && body.length > 20_000) throw new Error("Isi artikel maksimal 20.000 karakter.");
  const sectionId = toInt(fd.get("sectionId")) || null, fileId = kind === "EBOOK" ? toInt(fd.get("fileId")) || null : null;
  if (sectionId && !(await prisma.courseSection.count({ where: { id: sectionId, courseId } }))) throw new Error("Kelompok tidak ditemukan di kelas ini.");
  if (fileId && !(await prisma.courseFile.count({ where: { id: fileId, courseId, stored: { endsWith: ".pdf" } } }))) throw new Error("File PDF tidak ditemukan di kelas ini.");
  const isPublished = fd.get("isPublished") === "on";
  if (isPublished && !(url || body || fileId)) throw new Error("Materi belum ada isinya. Isi dulu, atau simpan tanpa mencentang Terbitkan.");
  const dur = kind === "VIDEO" ? toInt(fd.get("durationMin")) : 0;
  const author = kind === "EBOOK" ? optStr(fd.get("author"))?.slice(0, 100) ?? null : null;
  return { title: title.slice(0, 150), kind, url, body, fileId, author, sectionId, description: optStr(fd.get("description"))?.slice(0, 1000) ?? null, durationMin: dur > 0 ? Math.min(dur, 600) : null, isActive: fd.get("isActive") === "on", isPublished };
}

export async function createLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const courseId = toInt(fd.get("courseId"));
    await prisma.course.findUniqueOrThrow({ where: { id: courseId }, select: { id: true } });
    const last = await prisma.lesson.aggregate({ where: { courseId }, _max: { sortOrder: true } });
    const l = await prisma.lesson.create({ data: { ...(await readLesson(fd, courseId)), courseId, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    await audit(actor, "LESSON_CREATED", "affiliate", l.id, null, l);
    return done("Materi ditambahkan.", courseId);
  } catch (e) { return fail(e); }
}

export async function updateLesson(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const before = await prisma.lesson.findUniqueOrThrow({ where: { id } });
    const after = await prisma.lesson.update({ where: { id }, data: await readLesson(fd, before.courseId) });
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
    const cur = await prisma.lesson.findUniqueOrThrow({ where: { id }, select: { courseId: true, sectionId: true } });
    // Digeser di dalam kelompoknya sendiri.
    const all = await prisma.lesson.findMany({ where: { courseId: cur.courseId, sectionId: cur.sectionId }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true } });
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
