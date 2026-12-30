import { redirect } from "next/navigation";
import { Hourglass } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { getOnboarding } from "@/lib/services/onboarding";

/** Selama belum dibuka admin (Kelas Materi), semua halaman SM-Class menampilkan Coming Soon. */
export default async function SmClassLayout({ children }: { children: React.ReactNode }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  if ((await getOnboarding(aff.id)).smClassReady) return children;
  const t = await getTranslations("tools");
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="max-w-sm text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-[28px] bg-primary/10 text-primary"><Hourglass className="h-9 w-9" strokeWidth={1.7} /></span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink">{t("smClass.title")}</h1>
        <span className="mt-2 inline-block rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">{t("smClass.comingSoon")}</span>
        <p className="mt-3 text-sm text-ink-500">{t("smClass.notOpen")}</p>
      </div>
    </div>
  );
}
