"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { isVideoUrl } from "@/lib/services/onboarding";

/** Tandai video kelas selesai ditonton (hanya affiliate APPROVED, video aktif). */
export async function markLessonDone(lessonId: number) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") return;
  const l = await prisma.lesson.findFirst({ where: { id: lessonId, isActive: true, course: { isActive: true } }, select: { id: true, url: true, courseId: true, sortOrder: true, course: { select: { requireSequence: true } } } });
  if (!l || !isVideoUrl(l.url)) return;
  if (l.course.requireSequence) {
    // Tolak bila ada video sebelumnya yang belum selesai ditonton.
    // Topik tanpa video tidak ikut dihitung.
    const before = (await prisma.lesson.findMany({ where: { courseId: l.courseId, isActive: true, OR: [{ sortOrder: { lt: l.sortOrder } }, { sortOrder: l.sortOrder, id: { lt: l.id } }] }, select: { id: true, url: true } })).filter((b) => isVideoUrl(b.url));
    if (before.length) {
      const doneBefore = await prisma.lessonProgress.count({ where: { affiliateId: aff.id, lessonId: { in: before.map((b) => b.id) } } });
      if (doneBefore < before.length) return;
    }
  }
  await prisma.lessonProgress.upsert({
    where: { affiliateId_lessonId: { affiliateId: aff.id, lessonId } }, update: {}, create: { affiliateId: aff.id, lessonId },
  });
  revalidatePath("/member/kelas", "layout");
  revalidatePath("/member/sm-class");
}
