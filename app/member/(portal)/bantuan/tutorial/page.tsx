import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { TutorialAffiliate } from "@/components/affiliate/TutorialAffiliate";

export async function generateMetadata() {
  const t = await getTranslations("help.tutorial");
  return { title: t("title") };
}
export const dynamic = "force-dynamic";

export default async function TutorialPage() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  // Program contoh: BDK bila tersedia, selain itu program aktif pertama.
  const programs = await prisma.product.findMany({ where: { status: "ACTIVE", comingSoon: false }, orderBy: { id: "asc" }, select: { code: true, name: true } });
  const program = programs.find((p) => p.code === "BDK") ?? programs[0] ?? null;
  return <TutorialAffiliate code={aff.code} program={program} />;
}
