import Link from "next/link";
import { ArrowLeft, ArrowRight, GraduationCap, Package, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui";
import { programDriveLinks } from "@/lib/services/amunisi";

export async function generateMetadata() {
  const t = await getTranslations("tools");
  return { title: t("promoKit.metaTitle") };
}
export const dynamic = "force-dynamic";

const ICONS: Record<string, typeof Store> = { BDK: Store, AJS: GraduationCap };

export default async function AmunisiPage() {
  const t = await getTranslations("tools");
  const programs = await programDriveLinks();

  return (
    <div className="space-y-4">
      <Link href="/member/tools" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> {t("home.title")}</Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{t("promoKit.title")}</h1>
        <p className="text-sm text-slate-500">{t("promoKit.subtitle")}</p>
      </div>

      {programs.length === 0 && <Card className="p-4 text-center text-xs text-slate-500">{t("promoKit.empty")}</Card>}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {programs.map((p) => {
          const Icon = ICONS[p.code] ?? Package;
          const body = (
            <>
              <span className={`grid h-16 w-16 place-items-center rounded-2xl ${p.url ? "bg-brand-50 text-brand-600" : "bg-slate-200/70 text-slate-400"}`}><Icon className="h-8 w-8" strokeWidth={1.6} /></span>
              <span className={`mt-3 text-sm font-bold leading-snug ${p.url ? "text-ink" : "text-slate-400"}`}>{p.name}</span>
              {p.url ? (
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-xs font-semibold text-brand-600">{t("promoKit.open")} <ArrowRight className="h-3.5 w-3.5" /></span>
              ) : (
                <span className="mt-auto pt-3 text-xs text-slate-400">{t("promoKit.notClickable")}</span>
              )}
            </>
          );
          return (
            <li key={p.id}>
              {p.url ? (
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex h-full flex-col items-center rounded-2xl border-2 border-brand-500 bg-white px-3 py-4 text-center shadow-soft transition hover:-translate-y-0.5">{body}</a>
              ) : (
                <div aria-disabled="true" className="relative flex h-full flex-col items-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center">
                  <span className="absolute right-2 top-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{t("promoKit.soon")}</span>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
