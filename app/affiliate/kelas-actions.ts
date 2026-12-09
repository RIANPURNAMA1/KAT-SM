"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";

/** Tandai video kelas selesai ditonton (hanya affiliate APPROVED, video aktif). */
export async function markLessonDone(lessonId: number) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") return;
  const l = await prisma.lesson.findFirst({ where: { id: lessonId, isActive: true, course: { isActive: true } }, select: { id: true } });
  if (!l) return;
  await prisma.lessonProgress.upsert({
    where: { affiliateId_lessonId: { affiliateId: aff.id, lessonId } }, update: {}, create: { affiliateId: aff.id, lessonId },
  });
  revalidatePath("/affiliate/kelas", "layout");
}
