import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ChevronRight, ExternalLink, Hourglass, Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { materiFor } from "@/lib/services/course";
import { markLessonDone } from "@/app/member/kelas-actions";
import { cn } from "@/lib/utils";
import { KepalaSm, dua, pil } from "@/components/smclass/Bagian";
import { MateriInteraktif } from "@/components/smclass/Pemutar";
import { BacaBuku } from "@/components/smclass/BacaBuku";
import { SampulBuku } from "@/components/smclass/Ebook";

export const dynamic = "force-dynamic";

const kartu = "rounded-[18px] border border-slate-200/80 bg-white p-4 shadow-card sm:p-5";

export default async function MateriPage({ params }: { params: Promise<{ id: string }> }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [d, t] = await Promise.all([materiFor(aff.id, id), getTranslations("tools")]);
  if (!d) notFound();
  if (!d.terbuka || d.menu.segera) redirect("/member/sm-class");
  const { menu, bagian, materi, isi, berikut } = d;
  const punyaHalaman = bagian && (menu.layout === "LEVEL" || menu.layout === "CATEGORY" || bagian.isReference);
  const atas = punyaHalaman ? `/member/sm-class/${menu.id}/${bagian.id}` : `/member/sm-class/${menu.id}`;
  const kosong = (
    <div className={cn(kartu, "py-8 text-center")}>
      {materi.locked ? <Lock className="mx-auto h-8 w-8 text-slate-400" /> : <Hourglass className="mx-auto h-8 w-8 text-amber-600" strokeWidth={1.7} />}
      <p className="mt-2.5 text-[15px] font-semibold text-ink">{materi.locked ? t("smClass.lockedMateri") : t("smClass.soonTitle")}</p>
      <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-500">{materi.locked ? t("smClass.lockedMateriText") : t("smClass.soonText")}</p>
    </div>
  );

  // Ruang baca e-book: judul + penulis di kepala halaman, lalu viewer PDF internal.
  if (materi.kind === "EBOOK") return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center gap-3">
        <Link href={atas} aria-label={t("smClass.ebookTitle")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-primary shadow-card transition active:scale-95"><ArrowLeft className="h-[18px] w-[18px]" /></Link>
        <SampulBuku src={materi.cover} n={d.nomor} className="hidden w-9 sm:block" />
        <div className="min-w-0 flex-1 leading-tight">
          <h1 className="line-clamp-2 text-[15px] font-semibold text-ink sm:text-[17px]">{materi.title}</h1>
          {materi.author && <p className="mt-0.5 truncate text-[12px] text-ink-500">{materi.author}</p>}
        </div>
        <span className={cn(pil, "shrink-0", materi.terbit ? "bg-brand-50 text-brand-600" : "bg-amber-100 text-amber-800")}>{materi.terbit ? t("smClass.ebookBadge") : t("smClass.comingSoon")}</span>
      </div>
      {isi?.pdf ? <BacaBuku key={materi.id} id={materi.id} url={isi.pdf} title={materi.title} mulai={materi.baca?.page ?? 1} selesai={materi.done} kembali={atas} /> : kosong}
      {berikut && (
        <Link href={`/member/sm-class/materi/${berikut.id}`} className={cn(kartu, "flex items-center gap-3 !p-3.5 transition hover:shadow-soft active:scale-[.99] sm:!px-4")}>
          <span className="min-w-0 flex-1"><span className="block text-[11.5px] text-ink-500">{t("smClass.nextMateri")}</span><span className="mt-0.5 block text-[14px] font-semibold leading-snug text-ink">{berikut.title}</span></span>
          <ChevronRight className="h-[18px] w-[18px] shrink-0 text-primary" />
        </Link>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-3.5 sm:space-y-4">
      <KepalaSm kembali={atas} />
      <nav aria-label={t("smClass.breadcrumb")} className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-primary">
        <Link href={`/member/sm-class/${menu.id}`} className="hover:underline">{menu.title}</Link><span aria-hidden>/</span>
        {bagian && <>{punyaHalaman ? <Link href={atas} className="hover:underline">{bagian.title}</Link> : <span>{bagian.title}</span>}<span aria-hidden>/</span></>}
        <span aria-current="page">{t("smClass.materiN", { n: dua(d.nomor) })}</span>
      </nav>
      <div>
        <h1 className="text-[16px] font-semibold leading-snug text-ink sm:text-[18px]">{materi.title}</h1>
        <span className={cn(pil, "mt-1.5 text-[10.5px] uppercase tracking-wide", materi.terbit ? "bg-brand-50 text-brand-600" : "bg-amber-100 text-amber-800")}>{materi.terbit ? t(`smClass.kindLong.${materi.kind}`) : t("smClass.comingSoon")}</span>
      </div>

      {!isi ? kosong : (
        <MateriInteraktif key={materi.id} id={materi.id} title={materi.title} detik={isi.detik} selesai={materi.done} dilacak={d.dilacak} tandai={markLessonDone.bind(null, materi.id)}
          video={materi.kind === "VIDEO" ? { kind: isi.kind, url: isi.url, youtubeId: isi.youtubeId } : null}>
          {materi.kind === "ARTICLE" && isi.body && <article className={cn(kartu, "whitespace-pre-line break-words text-[14px] leading-[1.75] text-ink-700 sm:text-[15px]")}>{isi.body}</article>}
          {materi.kind === "LINK" && <a href={isi.url} target="_blank" rel="noopener noreferrer" className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-primary bg-white text-[14px] font-semibold text-primary transition active:scale-[.99]">{t("smClass.openLink")} <ExternalLink className="h-4 w-4" /></a>}
          {isi.description && <section className={kartu}><h2 className="text-[15px] font-semibold text-ink">{t("smClass.about")}</h2><p className="mt-1 whitespace-pre-line break-words text-[13px] leading-relaxed text-ink-500">{isi.description}</p></section>}
        </MateriInteraktif>
      )}

      {berikut && (
        <section className="space-y-2.5 pt-1">
          <h2 className="text-[15px] font-semibold text-ink">{t("smClass.navigation")}</h2>
          <Link href={`/member/sm-class/materi/${berikut.id}`} className={cn(kartu, "flex items-center gap-3 !p-3.5 transition hover:shadow-soft active:scale-[.99] sm:!px-4")}>
            <span className="min-w-0 flex-1"><span className="block text-[11.5px] text-ink-500">{t("smClass.nextMateri")}</span><span className="mt-0.5 block text-[14px] font-semibold leading-snug text-ink sm:text-[15px]">{berikut.title}</span></span>
            <ChevronRight className="h-[18px] w-[18px] shrink-0 text-primary" />
          </Link>
        </section>
      )}
    </div>
  );
}
