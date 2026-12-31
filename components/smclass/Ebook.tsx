import Link from "next/link";
import { BookOpen, CheckCircle2, ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Materi, Menu } from "@/lib/services/course";
import { cn } from "@/lib/utils";
import { Bilah, Judul, dua, kartuMenu, kosongSm, pil } from "./Bagian";

/** Sampul e-book kecil di kartu; tanpa gambar dipakai blok warna dengan nomor urut. */
export function SampulBuku({ src, n, className }: { src: string | null; n: number; className?: string }) {
  return (
    <span className={cn("relative block aspect-[2/3] shrink-0 overflow-hidden rounded-lg bg-brand-600 shadow-sm ring-1 ring-black/5", className)}>
      {src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
        : <span className="flex h-full w-full flex-col items-center justify-center gap-1 border-l-4 border-black/30 text-white"><BookOpen className="h-5 w-5" strokeWidth={1.6} /><span className="text-[11px] font-bold">{dua(n)}</span></span>}
    </span>
  );
}

/** Menu E-Book Wajib Baca: progres baca (jumlah buku selesai) lalu daftar buku dalam kartu ringkas. */
export async function DaftarEbook({ m }: { m: Menu }) {
  const t = await getTranslations("tools");
  const buku = m.semua, p = m.progres;
  return (
    <>
      <section className="rounded-[18px] border border-slate-200/80 bg-white p-4 shadow-card sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-ink">{t("smClass.readProgress")}</h2>
          {p.total > 0 && <span className="text-[13px] font-semibold text-primary">{t("smClass.booksDone", { done: p.done, total: p.total })}</span>}
        </div>
        {p.total > 0 && <div className="mt-2.5"><Bilah pct={p.pct} label={t("smClass.readProgress")} /></div>}
        <p className="mt-1.5 text-[12.5px] text-ink-500">{p.total > 0 ? (p.done >= p.total ? t("smClass.booksAllDone") : p.done ? t("smClass.booksLeft", { left: p.total - p.done }) : t("smClass.ebookStartHint")) : t("smClass.ebookProgressLater")}</p>
      </section>

      <section className="space-y-2.5 sm:space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <Judul>{t("smClass.ebookTitle")}</Judul>
          {buku.length > 0 && <span className="text-[12.5px] text-ink-500">{t("smClass.ebookCount", { count: buku.length })}</span>}
        </div>
        {buku.length === 0 ? <p className={kosongSm}>{t("smClass.ebookLater")}</p> : (
          <ul className="grid gap-2.5 sm:gap-3 lg:grid-cols-2">
            {buku.map((b, i) => <li key={b.id}><KartuBuku b={b} n={i + 1} /></li>)}
          </ul>
        )}
      </section>
    </>
  );
}

async function KartuBuku({ b, n }: { b: Materi; n: number }) {
  const t = await getTranslations("tools");
  const pct = b.baca ? Math.round((b.baca.page / b.baca.pages) * 100) : 0;
  const status = !b.terbit
    ? <span className={cn(pil, "bg-amber-100 text-amber-800")}>{t("smClass.comingSoon")}</span>
    : b.done
      ? <span className={cn(pil, "gap-1 bg-emerald-50 text-emerald-700")}><CheckCircle2 className="h-3.5 w-3.5" />{t("smClass.readDone")}</span>
      : b.baca && b.baca.page > 1
        ? <span className={cn(pil, "bg-brand-50 text-brand-600")}>{t("smClass.continueReading", { page: b.baca.page })} · {pct}%</span>
        : <span className={cn(pil, "bg-brand-50 text-brand-600")}>{t("smClass.readEbook")}</span>;
  const isi = (
    <>
      <SampulBuku src={b.cover} n={n} className={cn("w-[60px] sm:w-[66px]", !b.terbit && "opacity-80 grayscale-[35%]")} />
      <span className="flex min-w-0 flex-1 flex-col self-stretch">
        <span className={cn("block text-[14px] font-semibold leading-snug sm:text-[15px]", b.terbit ? "text-ink" : "text-slate-600")}>{b.title}</span>
        {b.author && <span className="mt-0.5 block text-[12px] text-ink-500">{b.author}</span>}
        {b.ringkas && <span className="mt-0.5 line-clamp-1 block text-[12px] text-ink-500">{b.ringkas}</span>}
        <span className="mt-auto block pt-2">{status}</span>
      </span>
      {b.terbit && <ChevronRight className="h-[18px] w-[18px] shrink-0 self-center text-primary" />}
    </>
  );
  return b.terbit
    ? <Link href={`/member/sm-class/materi/${b.id}`} className={cn(kartuMenu, "transition hover:shadow-soft active:scale-[.99]")}>{isi}</Link>
    : <div aria-disabled="true" className={cn(kartuMenu, "cursor-default")}>{isi}</div>;
}
