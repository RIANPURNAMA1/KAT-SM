import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BookOpen, CheckCircle2, Clock, Download, FileText, Hourglass, Lock, PlayCircle } from "lucide-react";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { courseFor } from "@/lib/services/course";
import { VideoPlayer } from "@/app/member/VideoPlayer";
import { fileExt, fileSize } from "@/lib/format-file";
import { markLessonDone } from "@/app/member/kelas-actions";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const course = await courseFor(aff.id, id);
  if (!course) notFound();
  const sp = await searchParams;
  const t = await getTranslations("tools");
  const { lessons, files } = course;
  const videos = lessons.filter((l) => l.hasVideo);
  const doneCount = videos.filter((l) => l.done).length;
  const pct = videos.length ? Math.round((doneCount / videos.length) * 100) : 0;
  // Topik bisa dibuka bila ada video atau teksnya; sisanya hanya tampil sebagai kurikulum.
  const bisaDibuka = (l: (typeof lessons)[number]) => !l.locked && (l.hasVideo || Boolean(l.description));
  // Video aktif: pilihan (?v=) → video pertama yang belum selesai → video pertama.
  const picked = lessons.find((l) => String(l.id) === sp.v);
  const cur = (picked && bisaDibuka(picked) ? picked : undefined) ?? videos.find((l) => !l.done) ?? videos[0] ?? lessons.find(bisaDibuka);
  const idx = cur ? lessons.indexOf(cur) : -1;
  const next = idx >= 0 ? lessons.slice(idx + 1).find((l) => l.hasVideo) : undefined;

  return (
    <div className="space-y-4">
      <Link href="/member/sm-class" className="inline-flex items-center gap-1 text-xs text-ink-500 hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> {t("smClass.title")}</Link>
      <div>
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-ink md:text-[30px]">{course.title}</h1>
        {course.description && <p className="mt-1 text-[13px] text-ink-500 md:text-sm">{course.description}</p>}
        {videos.length > 0 && <div className="mt-3 flex max-w-md items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${pct === 100 ? "bg-emerald-500" : "bg-primary"}`} style={{ width: `${pct}%` }} /></div>
          <span className="shrink-0 text-xs font-semibold text-ink-700">{t("course.progress", { done: doneCount, total: videos.length, pct })}</span>
        </div>}
      </div>

      {lessons.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-ink-500">{t("course.empty")}</div>
      ) : (
        <div className={cur ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]" : ""}>
          {cur && <div className="rounded-[22px] border border-slate-200/80 bg-white p-3 shadow-card sm:p-4">
            {cur.hasVideo && <VideoPlayer key={cur.id} videoId={cur.id} kind={cur.kind} url={cur.url} youtubeId={cur.youtubeId} title={cur.title} replay={cur.done} noSkip={course.requireSequence} onComplete={markLessonDone.bind(null, cur.id)} />}
            <div className={cur.hasVideo ? "mt-3" : "p-1"}>
              <p className="text-[11px] font-medium uppercase tracking-wide text-ink-500">{t("course.topicOf", { n: idx + 1, total: lessons.length })}</p>
              <h2 className="text-[17px] font-semibold text-ink">{cur.title}</h2>
              {cur.description && <p className="mt-1 whitespace-pre-line text-sm text-ink-500">{cur.description}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {cur.done && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> {t("course.alreadyDone")}</span>}
                {cur.done && next && <Link href={`?v=${next.id}`} scroll={false} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-white hover:brightness-110">{t("course.nextVideo")} <PlayCircle className="h-4 w-4" /></Link>}
              </div>
            </div>
          </div>}

          <ol className={`space-y-2 rounded-[22px] border border-slate-200/80 bg-white p-3 shadow-card ${cur ? "lg:max-h-[70vh] lg:overflow-y-auto" : ""}`}>
            {lessons.map((l, i) => {
              const on = l.id === cur?.id;
              return (
                <li key={l.id}>
                  {!l.hasVideo && !l.description ? (
                  <div className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-500">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-ink-700">{l.title}</span>
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-500"><Hourglass className="h-3 w-3" /> {t("course.notPublished")}</span>
                    </span>
                  </div>
                  ) : l.locked ? (
                  <div aria-disabled className="flex cursor-not-allowed items-center gap-3 rounded-2xl px-3 py-2.5 opacity-60" title={t("course.lockedTitle")}>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-400"><Lock className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink-700">{l.title}</span>
                      <span className="mt-0.5 block text-[11px] text-ink-500">{t("course.lockedText")}</span>
                    </span>
                  </div>
                  ) : (
                  <Link href={`?v=${l.id}`} scroll={false} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 transition ${on ? "bg-primary/10" : "hover:bg-slate-50"}`}>
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${l.done ? "bg-emerald-500 text-white" : on ? "bg-primary text-white" : "bg-slate-100 text-slate-500"}`}>
                      {l.done ? <CheckCircle2 className="h-4 w-4" /> : !l.hasVideo ? <BookOpen className="h-4 w-4" /> : on ? <PlayCircle className="h-4 w-4" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[13px] font-semibold ${on ? "text-primary" : "text-ink"}`}>{l.title}</span>
                      {l.durationMin && <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-500"><Clock className="h-3 w-3" /> {t("course.minutes", { count: l.durationMin })}</span>}
                    </span>
                  </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {files.length > 0 && (
        <section className="rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-card">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><FileText className="h-4 w-4 text-primary" /> {t("course.filesTitle")}</h2>
          <p className="text-xs text-ink-500">{t("course.filesText")}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {files.map((f) => (
              <li key={f.id}>
                <a href={f.href} className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 transition hover:border-primary hover:bg-primary/5 active:scale-[.99]">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-[10px] font-bold text-primary">{fileExt(f.name)}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-ink">{f.name}</span><span className="text-[11px] text-ink-500">{fileSize(f.size)}</span></span>
                  <Download className="h-4 w-4 shrink-0 text-primary" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
