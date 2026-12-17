import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, GraduationCap, PlayCircle } from "lucide-react";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { coursesFor } from "@/lib/services/course";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("tools");
  return { title: t("classes.metaTitle") };
}
export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const courses = await coursesFor(aff.id);
  const t = await getTranslations("tools");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink md:text-[34px]">{t("classes.title")}</h1>
        <p className="mt-1 text-[13px] text-ink-500 md:text-sm">{t("classes.subtitle")}</p>
      </div>

      {courses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-ink">{t("classes.emptyTitle")}</p>
          <p className="mt-1 text-xs text-ink-500">{t("classes.emptyText")}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:grid sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {courses.map((c) => {
            const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
            const finished = c.total > 0 && c.done >= c.total;
            return (
              <Link key={c.id} href={`/member/kelas/${c.id}`} className="group flex items-stretch gap-3 overflow-hidden rounded-[20px] border border-slate-200/80 bg-white p-2.5 shadow-card transition hover:shadow-soft active:scale-[.99] sm:block sm:rounded-[22px] sm:p-0 sm:hover:-translate-y-0.5">
                <div className="relative aspect-[4/3] w-[108px] shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-primary-700 via-primary to-brand-400 sm:aspect-video sm:w-full sm:rounded-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c.coverUrl ? <img src={c.coverUrl} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-white/80"><GraduationCap className="h-9 w-9 sm:h-12 sm:w-12" /></span>}
                  <span className="absolute bottom-2 right-2 hidden h-11 w-11 place-items-center rounded-full bg-white/90 text-primary shadow-card transition group-hover:scale-110 sm:grid"><PlayCircle className="h-6 w-6" /></span>
                  {finished && <span className="absolute left-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-white sm:left-3 sm:top-3 sm:inline-flex sm:h-auto sm:w-auto sm:gap-1 sm:px-2.5 sm:py-1 sm:text-[11px] sm:font-semibold"><CheckCircle2 className="h-3.5 w-3.5" /><span className="hidden sm:inline">{t("classes.completed")}</span></span>}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5 sm:block sm:p-4">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink sm:text-[15px]">{c.title}</p>
                    {c.description && <p className="mt-0.5 line-clamp-1 text-[11.5px] text-ink-500 sm:mt-1 sm:line-clamp-2 sm:text-xs">{c.description}</p>}
                  </div>
                  <div>
                    <div className="mt-2 flex items-center gap-3 text-[11px] text-ink-500 sm:mt-3">
                      <span className="inline-flex items-center gap-1"><PlayCircle className="h-3.5 w-3.5" /> {t("classes.videoCount", { count: c.total })}</span>
                      {c.minutes > 0 && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {t("classes.minutesShort", { count: c.minutes })}</span>}
                    </div>
                    <div className="mt-2 flex items-center gap-2 sm:mt-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${finished ? "bg-emerald-500" : "bg-primary"}`} style={{ width: `${pct}%` }} /></div>
                      <span className="w-9 shrink-0 text-right text-[11px] font-semibold text-ink-700">{pct}%</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
