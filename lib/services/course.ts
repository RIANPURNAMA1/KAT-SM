import { prisma } from "../db";
import { isVideoUrl, videoKind, type OnboardingVideo } from "./onboarding";

export type LessonView = { id: number; title: string; description: string | null; durationMin: number | null; url: string; done: boolean; locked: boolean; /** Videonya sudah ada. Topik tanpa video tetap tampil di kurikulum. */ hasVideo: boolean } & Pick<OnboardingVideo, "kind" | "youtubeId">;

/** Daftar kelas aktif + progres affiliate (video selesai / total). */
export async function coursesFor(affiliateId: number) {
  const [courses, done] = await Promise.all([
    prisma.course.findMany({
      where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: { lessons: { where: { isActive: true }, select: { id: true, url: true } } },
    }),
    prisma.lessonProgress.findMany({ where: { affiliateId }, select: { lessonId: true } }),
  ]);
  const doneIds = new Set(done.map((d) => d.lessonId));
  return courses.map((c) => {
    const ls = c.lessons.filter((l) => isVideoUrl(l.url));
    return {
      id: c.id, title: c.title, description: c.description, badge: c.badge, topics: c.lessons.length,
      total: ls.length, done: ls.filter((l) => doneIds.has(l.id)).length,
    };
  });
}

/** Satu kelas beserta daftar videonya (urut) dan status selesai tiap video. */
export async function courseFor(affiliateId: number, id: number) {
  const c = await prisma.course.findFirst({
    where: { id, isActive: true },
    include: { files: { orderBy: { id: "asc" } }, lessons: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
  });
  if (!c) return null;
  const done = await prisma.lessonProgress.findMany({ where: { affiliateId, lessonId: { in: c.lessons.map((l) => l.id) } }, select: { lessonId: true } });
  const doneIds = new Set(done.map((d) => d.lessonId));
  // Berurutan: video terbuka bila semua video sebelumnya sudah selesai ditonton.
  let blocked = false;
  const lessons: LessonView[] = c.lessons.map((l) => {
      if (!isVideoUrl(l.url)) return { id: l.id, title: l.title, description: l.description, durationMin: null, url: "", done: false, locked: false, hasVideo: false, kind: "embed" };
      const done = doneIds.has(l.id);
      const locked = c.requireSequence && blocked;
      if (!done) blocked = true;
      return { id: l.id, title: l.title, description: l.description, durationMin: l.durationMin, url: l.url.trim(), done, locked, hasVideo: true, ...videoKind(l.url.trim()) };
    });
  const files = c.files.map((f) => ({ id: f.id, name: f.name, size: f.size, href: `/api/media/files/${f.stored}` }));
  return { id: c.id, title: c.title, description: c.description, coverUrl: c.coverUrl, requireSequence: c.requireSequence, lessons, files };
}
