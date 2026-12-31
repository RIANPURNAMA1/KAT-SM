import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ChevronRight, ExternalLink, FolderOpen, Lock, Play } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { smClass } from "@/lib/services/course";
import { cn } from "@/lib/utils";
import { VideoReplay } from "@/app/member/VideoReplay";
import { Bilah, Judul, KepalaSm, Spanduk, dua, ikonMenu, judulMenu, kartuMenu, kosongSm, labelMenu, pil, teksMenu } from "@/components/smclass/Bagian";
import { PemutarSambutan } from "@/components/smclass/Pemutar";

export async function generateMetadata() {
  const t = await getTranslations("tools");
  return { title: t("smClass.metaTitle") };
}
export const dynamic = "force-dynamic";

const kartu = "rounded-[18px] border border-slate-200/80 bg-white p-4 shadow-card sm:p-5";

/** Beranda SM-Class: orientasi wajib → progres → menu pembelajaran → panduan sistem. */
export default async function SmClassPage() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const [{ ob, menus, terbuka, progres, lanjut }, t] = await Promise.all([smClass(aff.id), getTranslations("tools")]);
  const video = ob.videos.find((v) => !ob.doneIds.has(v.id)) ?? ob.videos[0];
  const detik = video && !terbuka ? (await prisma.videoPosition.findUnique({ where: { affiliateId_videoId: { affiliateId: aff.id, videoId: video.id } } }))?.seconds ?? 0 : 0;
  const utama = menus.filter((m) => m.nomor !== null), panduan = menus.filter((m) => m.nomor === null);
  const label = new Map(await Promise.all(menus.map(async (m) => [m.id, await labelMenu(m)] as const)));

  return (
    <div className="space-y-4 sm:space-y-5">
      <KepalaSm kembali="/member" />
      <Spanduk label={t("smClass.badge")} judul={t("smClass.heroTop")} judul2={t("smClass.heroBottom")} teks={t("smClass.heroText")} />

      <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-2">
        {video && (
          <section className={kartu}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[16px] font-bold tracking-tight text-ink sm:text-[17px]">{t("smClass.startHere")}</h2>
              <span className={cn(pil, "uppercase", terbuka ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800")}>{terbuka ? t("smClass.done") : t("smClass.required")}</span>
            </div>
            <p className="mb-3 mt-0.5 text-[13px] font-semibold text-primary">{video.title}{!terbuka && ob.videos.length > 1 ? ` · ${t("smClass.videoOf", { n: ob.videos.indexOf(video) + 1, total: ob.videos.length })}` : ""}</p>
            <PemutarSambutan key={`${video.id}-${terbuka}`} id={video.id} title={video.title} kind={video.kind} url={video.url} youtubeId={video.youtubeId} detik={detik} selesai={terbuka} />
            {terbuka ? <p className="mt-2.5 text-[12.5px] text-ink-500">{t("smClass.welcomeDone")}</p> : (
              <>
                <p className="mt-2.5 text-[12.5px] font-semibold text-primary">{t("smClass.watchToOpen")}</p>
                <p className="mt-2.5 rounded-xl bg-brand-50 py-2 text-center text-[12.5px] font-semibold text-brand-600">{detik > 0 ? t("smClass.statusHalf") : t("smClass.statusNew")}</p>
              </>
            )}
            {terbuka && ob.videos.slice(1).map((v) => (
              <div key={v.id} className="mt-3 border-t border-slate-100 pt-3">
                <VideoReplay videoId={v.id} kind={v.kind} url={v.url} youtubeId={v.youtubeId} title={v.title}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><Play className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-ink">{v.title}</span>
                </VideoReplay>
              </div>
            ))}
          </section>
        )}

        {terbuka ? (
          <section className={kartu}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[16px] font-bold tracking-tight text-ink sm:text-[17px]">{t("smClass.myProgress")}</h2>
              {progres.total > 0 && <span className="text-[20px] font-bold text-primary">{progres.pct}%</span>}
            </div>
            <p className="mt-1 text-[12.5px] text-ink-500">{progres.total > 0 ? t("smClass.availableDone", { done: progres.done, total: progres.total }) : t("smClass.progressLater")}</p>
            {progres.total > 0 && <div className="mt-3"><Bilah pct={progres.pct} label={t("smClass.myProgress")} /></div>}
            {lanjut ? (
              <Link href={`/member/sm-class/materi/${lanjut.id}`} className="mt-3.5 flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-primary text-[14px] font-semibold text-white transition hover:brightness-110 active:scale-[.99]">{progres.done ? t("smClass.continue") : t("smClass.start")} <ChevronRight className="h-[18px] w-[18px]" /></Link>
            ) : progres.total > 0 && <p className="mt-3.5 flex items-center gap-2 text-[12.5px] font-semibold text-emerald-700"><CheckCircle2 className="h-[18px] w-[18px]" /> {t("smClass.allDone")}</p>}
          </section>
        ) : (
          <section className={kartu}>
            <h2 className="flex items-center gap-2 text-[16px] font-bold tracking-tight text-ink sm:text-[17px]"><Lock className="h-[18px] w-[18px] text-slate-400" /> {t("smClass.lockedTitle")}</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-500">{t("smClass.lockedText")}</p>
          </section>
        )}
      </div>

      <section className="space-y-2.5 sm:space-y-3">
        <Judul teks={terbuka ? t("smClass.menuText") : undefined}>{t("smClass.menuTitle")}</Judul>
        {utama.length === 0 && <p className={kosongSm}>{t("smClass.menuEmpty")}</p>}
        <ol className="grid gap-2.5 sm:gap-3 lg:grid-cols-2">
          {utama.map((m) => {
            const bisa = terbuka && !m.segera;
            const isi = (
              <>
                <span className={cn(ikonMenu, "rounded-full text-[13px] font-bold", bisa ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-400")}>{dua(m.nomor!)}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn(judulMenu, bisa ? "text-ink" : "text-slate-600")}>{m.title}</span>
                  {m.description && <span className={cn(teksMenu, "line-clamp-2")}>{m.description}</span>}
                  {m.segera ? <span className={cn(pil, "mt-2 bg-amber-100 text-amber-800")}>{t("smClass.comingSoon")}</span>
                    : terbuka && <span className={cn(pil, "mt-2 bg-brand-50 text-brand-600")}>{label.get(m.id)}</span>}
                  {bisa && m.progres.total > 0 && (
                    <span className="mt-2.5 block">
                      <span className="mb-1 flex justify-between text-[11.5px] font-semibold text-primary"><span>{t("smClass.countDone", { done: m.progres.done, total: m.progres.total })}</span><span>{m.progres.pct}%</span></span>
                      <Bilah pct={m.progres.pct} label={m.title} />
                    </span>
                  )}
                </span>
                {bisa ? <ChevronRight className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" />
                  : !terbuka && !m.segera && <Lock aria-label={t("smClass.locked")} className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />}
              </>
            );
            return (
              <li key={m.id}>
                {bisa ? <Link href={`/member/sm-class/${m.id}`} className={cn(kartuMenu, "transition hover:shadow-soft active:scale-[.99]")}>{isi}</Link>
                  : <div aria-disabled="true" className={cn(kartuMenu, "cursor-default")}>{isi}</div>}
              </li>
            );
          })}
        </ol>
      </section>

      {(panduan.length > 0 || (terbuka && ob.materialsUrl)) && (
        <section className="space-y-2.5 sm:space-y-3">
          <Judul>{t("smClass.guide")}</Judul>
          <div className="grid gap-2.5 sm:gap-3 lg:grid-cols-2">
            {panduan.map((m) => {
              const bisa = terbuka && !m.segera;
              const isi = (
                <>
                  <span className={cn(ikonMenu, "rounded-xl", bisa ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-400")}><Play className="h-[18px] w-[18px]" strokeWidth={1.8} /></span>
                  <span className="min-w-0 flex-1">
                    <span className={cn(judulMenu, bisa ? "text-ink" : "text-slate-600")}>{m.title}</span>
                    {m.description && <span className={cn(teksMenu, "line-clamp-2")}>{m.description}</span>}
                    {m.segera ? <span className={cn(pil, "mt-2 bg-amber-100 text-amber-800")}>{t("smClass.comingSoon")}</span>
                      : terbuka && <span className={cn(pil, "mt-2 bg-brand-50 text-brand-600")}>{label.get(m.id)}</span>}
                  </span>
                  {bisa ? <ChevronRight className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" />
                    : !terbuka && !m.segera && <Lock aria-label={t("smClass.locked")} className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />}
                </>
              );
              return bisa ? <Link key={m.id} href={`/member/sm-class/${m.id}`} className={cn(kartuMenu, "transition hover:shadow-soft active:scale-[.99]")}>{isi}</Link>
                : <div key={m.id} aria-disabled="true" className={cn(kartuMenu, "cursor-default")}>{isi}</div>;
            })}
            {terbuka && ob.materialsUrl && (
              <a href={ob.materialsUrl} target="_blank" rel="noopener noreferrer" className={cn(kartuMenu, "transition hover:shadow-soft")}>
                <span className={cn(ikonMenu, "rounded-xl bg-brand-50 text-brand-600")}><FolderOpen className="h-[18px] w-[18px]" strokeWidth={1.8} /></span>
                <span className="min-w-0 flex-1"><span className={cn(judulMenu, "text-ink")}>{t("smClass.materialsTitle")}</span><span className={teksMenu}>{t("smClass.materialsText")}</span></span>
                <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              </a>
            )}
          </div>
        </section>
      )}
      {terbuka && <p className="text-center text-xs text-ink-500">{t("smClass.footnote")}</p>}
    </div>
  );
}
