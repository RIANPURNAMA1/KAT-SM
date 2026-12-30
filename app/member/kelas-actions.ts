"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { materiFor } from "@/lib/services/course";

/** Tandai materi selesai: hanya materi terbit yang dilacak, orientasi sudah beres, dan tidak sedang terkunci urutan. */
export async function markLessonDone(lessonId: number) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED" || !Number.isInteger(lessonId)) return;
  const d = await materiFor(aff.id, lessonId);
  if (!d?.isi || !d.dilacak) return;
  await prisma.lessonProgress.upsert({
    where: { affiliateId_lessonId: { affiliateId: aff.id, lessonId } }, update: {}, create: { affiliateId: aff.id, lessonId },
  });
  revalidatePath("/member/sm-class", "layout");
}
