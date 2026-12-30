import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight, ExternalLink, Hourglass, Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { materiFor } from "@/lib/services/course";
import { markLessonDone } from "@/app/member/kelas-actions";
import { cn } from "@/lib/utils";
import { KepalaSm, dua, pil } from "@/components/smclass/Bagian";
import { MateriInteraktif } from "@/components/smclass/Pemutar";
import { BacaPdf } from "@/components/smclass/BacaPdf";

export const dynamic = "force-dynamic";

const kartu = "rounded-[22px] border border-slate-200/80 bg-white p-5 shadow-card";

export default async function MateriPage({ params }: { params: Promise<{ id: string }> }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [d, t] = await Promise.all([materiFor(aff.id, id), getTranslations("tools")]);
  if (!d) notFound();
  if (!d.terbuka) redirect("/member/sm-class");
  const { menu, bagian, materi, isi, berikut } = d;
  const punyaHalaman = bagian && (menu.layout === "LEVEL" || menu.layout === "CATEGORY" || bagian.isReference);
  const atas = punyaHalaman ? `/member/sm-class/${menu.id}/${bagian.id}` : `/member/sm-class/${menu.id}`;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <KepalaSm kembali={atas} />
      <nav aria-label={t("smClass.breadcrumb")} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-primary">
        <Link href={`/member/sm-class/${menu.id}`} className="hover:underline">{menu.title}</Link><span aria-hidden>/</span>
        {bagian && <>{punyaHalaman ? <Link href={atas} className="hover:underline">{bagian.title}</Link> : <span>{bagian.title}</span>}<span aria-hidden>/</span></>}
        <span aria-current="page">{t("smClass.materiN", { n: dua(d.nomor) })}</span>
      </nav>
      <div>
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink sm:text-[32px]">{materi.title}</h1>
        <span className={cn(pil, "mt-2 uppercase", materi.terbit ? "bg-brand-50 text-brand-600" : "bg-amber-50 text-amber-800")}>{materi.terbit ? t(`smClass.kindLong.${materi.kind}`) : t("smClass.comingSoon")}</span>
      </div>

      {!isi ? (
        <div className={cn(kartu, "py-10 text-center")}>
          {materi.locked ? <Lock className="mx-auto h-9 w-9 text-slate-400" /> : <Hourglass className="mx-auto h-9 w-9 text-amber-600" strokeWidth={1.7} />}
          <p className="mt-3 text-[16px] font-bold text-ink">{materi.locked ? t("smClass.lockedMateri") : t("smClass.soonTitle")}</p>
          <p className="mx-auto mt-1 max-w-sm text-[13.5px] leading-relaxed text-ink-500">{materi.locked ? t("smClass.lockedMateriText") : t("smClass.soonText")}</p>
        </div>
      ) : (
        <MateriInteraktif key={materi.id} id={materi.id} title={materi.title} detik={isi.detik} selesai={materi.done} dilacak={d.dilacak} wajibTonton={menu.requireSequence} tandai={markLessonDone.bind(null, materi.id)}
          video={materi.kind === "VIDEO" ? { kind: isi.kind, url: isi.url, youtubeId: isi.youtubeId } : null}>
          {materi.kind === "EBOOK" && isi.pdf && <BacaPdf url={isi.pdf} title={materi.title} />}
          {materi.kind === "ARTICLE" && isi.body && <article className={cn(kartu, "whitespace-pre-line break-words text-[15px] leading-[1.75] text-ink-700")}>{isi.body}</article>}
          {materi.kind === "LINK" && <a href={isi.url} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-primary bg-white text-[15px] font-semibold text-primary transition active:scale-[.99]">{t("smClass.openLink")} <ExternalLink className="h-4 w-4" /></a>}
          {isi.description && <section className={kartu}><h2 className="text-[17px] font-bold text-ink">{t("smClass.about")}</h2><p className="mt-1.5 whitespace-pre-line break-words text-[14px] leading-relaxed text-ink-500">{isi.description}</p></section>}
        </MateriInteraktif>
      )}

      {berikut && (
        <section className="space-y-3 pt-1">
          <h2 className="text-[17px] font-bold text-ink">{t("smClass.navigation")}</h2>
          <Link href={`/member/sm-class/materi/${berikut.id}`} className={cn(kartu, "flex items-center gap-3 !p-4 transition hover:shadow-soft active:scale-[.99]")}>
            <span className="min-w-0 flex-1"><span className="block text-xs text-ink-500">{t("smClass.nextMateri")}</span><span className="mt-0.5 block text-[15.5px] font-bold leading-snug text-ink">{berikut.title}</span></span>
            <ChevronRight className="h-5 w-5 shrink-0 text-primary" />
          </Link>
        </section>
      )}
    </div>
  );
}
