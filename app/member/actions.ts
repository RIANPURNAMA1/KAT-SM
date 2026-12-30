"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { getOnboarding } from "@/lib/services/onboarding";
import { getTranslations } from "next-intl/server";

async function approvedAffiliate() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") throw new Error((await getTranslations("dashboard.misc"))("notApproved"));
  return aff;
}

/** Affiliate memilih produk yang akan dipromosikan (hanya produk ACTIVE). */
export async function joinProduct(fd: FormData) {
  const aff = await approvedAffiliate();
  const productId = Number(fd.get("productId"));
  const product = await prisma.product.findFirst({ where: { id: productId, status: "ACTIVE" } });
  if (!product) return;
  await prisma.affiliateProduct.upsert({
    where: { affiliateId_productId: { affiliateId: aff.id, productId } }, update: {}, create: { affiliateId: aff.id, productId },
  });
  await audit(null, "AFFILIATE_PRODUCT_SELF_ASSIGNED", "affiliate", aff.id, null, { product: product.code });
  revalidatePath("/member");
  revalidatePath("/member/program", "layout");
}

/** Berhenti memasarkan produk: link referral berhenti mencatat klik baru; riwayat tetap tersimpan. */
export async function leaveProduct(fd: FormData) {
  const aff = await approvedAffiliate();
  const productId = Number(fd.get("productId"));
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { code: true } });
  await prisma.affiliateProduct.deleteMany({ where: { affiliateId: aff.id, productId } });
  await audit(null, "AFFILIATE_PRODUCT_SELF_UNASSIGNED", "affiliate", aff.id, { product: product?.code }, null);
  revalidatePath("/member");
  revalidatePath("/member/program", "layout");
}

/** Tandai satu video onboarding selesai. Hanya boleh bila semua video sebelumnya sudah selesai. */
export async function markVideoDone(videoId: number) {
  const aff = await approvedAffiliate();
  const { videos, doneIds } = await getOnboarding(aff.id);
  const i = videos.findIndex((v) => v.id === videoId);
  if (i < 0) return;
  if (!videos.slice(0, i).every((v) => doneIds.has(v.id))) return;
  await prisma.affiliateVideoProgress.upsert({
    where: { affiliateId_videoId: { affiliateId: aff.id, videoId } }, update: {}, create: { affiliateId: aff.id, videoId },
  });
  revalidatePath("/member");
  revalidatePath("/member/sm-class", "layout");
  revalidatePath("/member/program", "layout");
}
