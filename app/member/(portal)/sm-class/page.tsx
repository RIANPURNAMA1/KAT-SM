import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ChevronRight, ExternalLink, FolderOpen, GraduationCap, PlayCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { coursesFor } from "@/lib/services/course";
import { getOnboarding } from "@/lib/services/onboarding";

export async function generateMetadata() {
  const t = await getTranslations("tools");
  return { title: t("smClass.metaTitle") };
}
export const dynamic = "force-dynamic";

/** Beranda SM-Class: daftar program pembelajaran (= Kelas Materi di admin), video selamat datang, dan bank materi. */
export default async function SmClassPage() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const [ob, courses, t] = await Promise.all([getOnboarding(aff.id), coursesFor(aff.id), getTranslations("tools")]);
  const totalVideo = ob.videos.length;
  const sambutanSelesai = ob.doneCount >= totalVideo;

  const sambutan = totalVideo > 0 && (
    <Link href="/member/sm-class/video" className={`flex items-center gap-3 rounded-[20px] border bg-white p-4 shadow-card transition hover:shadow-soft active:scale-[.99] ${sambutanSelesai ? "border-slate-200/80" : "border-primary"}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${sambutanSelesai ? "bg-emerald-50 text-emerald-600" : "bg-primary text-white"}`}>{sambutanSelesai ? <CheckCircle2 className="h-5 w-5" /> : <PlayCircle className="h-6 w-6" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{t("smClass.welcomeVideos")}</span>
        <span className="mt-0.5 block text-xs text-ink-500">{sambutanSelesai ? "" : `${t("smClass.watchFirst")} · `}{t("smClass.progress", { done: ob.doneCount, total: totalVideo })}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-primary" />
    </Link>
  );

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold tracking-tight text-slate-900">{t("smClass.title")}</h1>

      <section className="logo-grad-hero relative overflow-hidden rounded-[24px] px-5 py-6 text-white sm:px-8 sm:py-9">
        <span aria-hidden className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-white/[.07]" />
        <GraduationCap aria-hidden className="absolute bottom-6 right-8 hidden h-28 w-28 text-white/20 sm:block" strokeWidth={1.2} />
        <div className="relative">
          <span className="inline-flex rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide">{t("smClass.badge")}</span>
          <p className="mt-4 text-[30px] font-bold leading-[1.12] tracking-tight sm:text-[40px]">{t("smClass.heroTop")}<span className="block text-[23px] sm:text-[32px]">{t("smClass.heroBottom")}</span></p>
          <p className="mt-3 max-w-md text-[13px] leading-relaxed text-white/85 sm:text-sm">{t("smClass.heroText")}</p>
        </div>
      </section>

      {/* Video selamat datang wajib untuk member baru: di atas selama belum selesai, setelah itu pindah ke bawah. */}
      {!sambutanSelesai && sambutan}

      <section>
        <h2 className="text-[18px] font-bold tracking-tight text-ink">{t("smClass.programs")}</h2>
        <p className="mt-0.5 text-[13px] text-ink-500">{t("smClass.programsText")}</p>
        {courses.length === 0 ? (
          <p className="mt-3 rounded-[20px] border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-ink-500">{t("smClass.programsEmpty")}</p>
        ) : (
          <ol className="mt-3 grid gap-3 lg:grid-cols-2 lg:gap-4">
            {courses.map((c, i) => (
              <li key={c.id}>
                <Link href={`/member/kelas/${c.id}`} className="flex h-full items-start gap-3.5 rounded-[20px] border border-slate-200/80 bg-white p-4 shadow-card transition hover:shadow-soft active:scale-[.99] sm:p-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-50 text-[15px] font-bold text-brand-600">{String(i + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-bold leading-snug text-ink">{c.title}</span>
                    {c.description && <span className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-500">{c.description}</span>}
                    <span className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-50 px-3 py-1 text-[11.5px] font-semibold text-brand-600">{c.badge || (c.topics > 0 ? t("smClass.topicCount", { count: c.topics }) : t("smClass.soon"))}</span>
                      {c.done > 0 && <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5" /> {t("smClass.progress", { done: c.done, total: c.total })}</span>}
                    </span>
                  </span>
                  <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      {sambutanSelesai && sambutan}
      {ob.materialsUrl && (
        <a href={ob.materialsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-[20px] border border-slate-200/80 bg-white p-4 shadow-card transition hover:shadow-soft">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><FolderOpen className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink">{t("smClass.materialsTitle")}</span><span className="mt-0.5 block text-xs text-ink-500">{t("smClass.materialsText")}</span></span>
          <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
        </a>
      )}
      {courses.length > 0 && <p className="text-center text-xs text-ink-500">{t("smClass.footnote")}</p>}
    </div>
  );
}
