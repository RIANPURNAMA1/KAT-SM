import { CheckCircle2, ExternalLink, FolderOpen, Lock, PlayCircle } from "lucide-react";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { getOnboarding } from "@/lib/services/onboarding";
import { Card } from "@/components/ui";
import { VideoPlayer } from "../../VideoPlayer";
import { VideoReplay } from "../../VideoReplay";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("tools");
  return { title: t("smClass.metaTitle") };
}
export const dynamic = "force-dynamic";

export default async function SmClassPage() {
  const aff = (await getCurrentAffiliate())!;
  const ob = await getOnboarding(aff.id);
  const t = await getTranslations("tools");
  const total = ob.videos.length;
  // Video aktif = video pertama yang belum selesai.
  const currentIdx = ob.videos.findIndex((v) => !ob.doneIds.has(v.id));
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{t("smClass.title")}</h1>
        <p className="text-sm text-slate-500">{t("smClass.subtitle")}</p>
      </div>
      {ob.materialsUrl && (
        <a href={ob.materialsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl border border-slate-200/70 bg-white p-4 shadow-card hover:border-primary">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-500 text-white"><FolderOpen className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{t("smClass.materialsTitle")}</span><span className="block text-xs text-slate-500">{t("smClass.materialsText")}</span></span>
          <ExternalLink className="h-4 w-4 text-slate-400" />
        </a>
      )}
      {total === 0 && <Card className="p-5 text-center text-sm text-slate-500">{t("smClass.empty")}</Card>}
      {total > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-slate-900">{t("smClass.welcomeVideos")}</h2>
            <span className="text-xs text-slate-500">{t("smClass.progress", { done: ob.doneCount, total })}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(ob.doneCount / total) * 100}%` }} /></div>
          {ob.videos.map((v, i) => {
            const done = ob.doneIds.has(v.id);
            const active = i === currentIdx;
            const locked = !done && !active;
            return (
              <Card key={v.id} className={`p-4 ${locked ? "opacity-70" : ""}`}>
                {done ? (
                  <VideoReplay videoId={v.id} kind={v.kind} url={v.url} youtubeId={v.youtubeId} title={v.title}>
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${done ? "bg-emerald-500 text-white" : active ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-400"}`}>
                    {done ? <CheckCircle2 className="h-5 w-5" /> : locked ? <Lock className="h-4 w-4" /> : <PlayCircle className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{t("smClass.videoN", { n: i + 1 })}</p>
                    <p className="truncate text-sm font-semibold text-slate-900">{v.title}</p>
                    {active && v.description && <p className="mt-0.5 text-xs text-slate-500">{v.description}</p>}
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400 sm:text-xs">{done ? t("smClass.watchAgain") : active ? t("smClass.watching") : t("smClass.locked")}</span>
                  </VideoReplay>
                ) : (
                  <div className="flex items-center gap-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${done ? "bg-emerald-500 text-white" : active ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-400"}`}>
                    {done ? <CheckCircle2 className="h-5 w-5" /> : locked ? <Lock className="h-4 w-4" /> : <PlayCircle className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{t("smClass.videoN", { n: i + 1 })}</p>
                    <p className="truncate text-sm font-semibold text-slate-900">{v.title}</p>
                    {active && v.description && <p className="mt-0.5 text-xs text-slate-500">{v.description}</p>}
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400 sm:text-xs">{done ? t("smClass.watchAgain") : active ? t("smClass.watching") : t("smClass.locked")}</span>
                  </div>
                )}
                {active && <div className="mt-4"><VideoPlayer videoId={v.id} kind={v.kind} url={v.url} youtubeId={v.youtubeId} title={v.title} /></div>}
              </Card>
            );
          })}
        </section>
      )}

    </div>
  );
}
