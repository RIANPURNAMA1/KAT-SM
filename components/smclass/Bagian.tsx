import Link from "next/link";
import { ArrowLeft, BookOpen, ChevronRight, FileText, Link2, Lock, Play, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Materi, Menu, Progres } from "@/lib/services/course";
import type { Kind } from "@/lib/sm-class-jenis";
import { cn } from "@/lib/utils";

export const IKON: Record<Kind, LucideIcon> = { VIDEO: Play, ARTICLE: BookOpen, EBOOK: FileText, LINK: Link2 };
export const dua = (n: number) => String(n).padStart(2, "0");

/** Kepala halaman SM-Class: tombol kembali, judul, dan ikon buku. */
export async function KepalaSm({ kembali }: { kembali: string }) {
  const [t, tc] = await Promise.all([getTranslations("tools"), getTranslations("common")]);
  return (
    <div className="flex items-center gap-3">
      <Link href={kembali} aria-label={tc("back")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-primary shadow-card transition active:scale-95"><ArrowLeft className="h-5 w-5" /></Link>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-[18px] font-bold tracking-tight text-ink">{t("smClass.title")}</p>
        <p className="text-xs text-ink-500">Sukses Mendunia</p>
      </div>
      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><BookOpen className="h-5 w-5" /></span>
    </div>
  );
}

/** Kartu biru bergradasi di bagian atas setiap halaman. */
export function Spanduk({ label, judul, judul2, teks }: { label: string; judul: string; judul2?: string | null; teks?: string | null }) {
  return (
    <section className="logo-grad-hero relative overflow-hidden rounded-[24px] px-5 py-6 text-white sm:px-8 sm:py-8">
      <span aria-hidden className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-white/[.07]" />
      <div className="relative">
        <span className="inline-flex rounded-full bg-[#fff] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#2A5AAA]">{label}</span>
        <h1 className="mt-4 max-w-xl text-[26px] font-bold leading-[1.18] tracking-tight sm:text-[34px]">{judul}{judul2 && <span className="block text-[20px] sm:text-[26px]">{judul2}</span>}</h1>
        {teks && <p className="mt-2.5 max-w-xl text-[13px] leading-relaxed text-white/90 sm:text-sm">{teks}</p>}
      </div>
    </section>
  );
}

export function Bilah({ pct, label }: { pct: number; label: string }) {
  return (
    <span role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="block h-2 overflow-hidden rounded-full bg-slate-200">
      <span className="block h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
    </span>
  );
}

/** "Progres Pembelajaran 2/3" di halaman menu. Tidak menampilkan angka bila belum ada materi terbit. */
export async function ProgresMenu({ p, judul }: { p: Progres; judul?: string }) {
  const t = await getTranslations("tools");
  const nama = judul ?? t("smClass.menuProgress");
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[16px] font-bold text-ink">{nama}</h2>
        {p.total > 0 && <span className="text-sm font-bold text-primary">{p.done}/{p.total}</span>}
      </div>
      {p.total > 0 && <div className="mt-2.5"><Bilah pct={p.pct} label={nama} /></div>}
      <p className="mt-2 text-[13px] text-ink-500">{p.total > 0 ? t("smClass.availableDone", { done: p.done, total: p.total }) : t("smClass.progressLater")}</p>
    </section>
  );
}

export function Judul({ children, teks }: { children: React.ReactNode; teks?: string }) {
  return (
    <div>
      <h2 className="text-[19px] font-bold tracking-tight text-ink">{children}</h2>
      {teks && <p className="mt-0.5 text-[13px] text-ink-500">{teks}</p>}
    </div>
  );
}

export const pil = "inline-flex items-center rounded-full px-3 py-1 text-[11.5px] font-semibold";

/** Status satu materi: Coming Soon, Terkunci, Selesai, atau jenis materinya. */
export async function StatusMateri({ m }: { m: Materi }) {
  const t = await getTranslations("tools");
  if (!m.terbit) return <span className={cn(pil, "bg-amber-50 text-amber-800")}>{t("smClass.comingSoon")}</span>;
  if (m.done) return <span className={cn(pil, "bg-emerald-50 text-emerald-700")}>{t("smClass.done")}</span>;
  if (m.locked) return <span className={cn(pil, "bg-slate-100 text-slate-600")}>{t("smClass.locked")}</span>;
  return <span className={cn(pil, "bg-brand-50 text-brand-600")}>{t(`smClass.kind.${m.kind}`)}{m.durationMin ? ` • ${t("smClass.minutes", { count: m.durationMin })}` : ""}</span>;
}

/** Satu baris materi. `rapat` = di dalam bab, tanpa kartu sendiri. */
export function BarisMateri({ m, rapat }: { m: Materi; rapat?: boolean }) {
  const Ikon = m.locked ? Lock : IKON[m.kind];
  return (
    <Link href={`/member/sm-class/materi/${m.id}`} className={cn("flex items-center gap-3.5 transition active:scale-[.99]", rapat ? "py-3" : "h-full rounded-[20px] border border-slate-200/80 bg-white p-4 shadow-card hover:shadow-soft")}>
      <span className={cn("grid shrink-0 place-items-center bg-brand-50 text-brand-600", rapat ? "h-10 w-10 rounded-full" : "h-14 w-14 rounded-2xl")}><Ikon className={rapat ? "h-[18px] w-[18px]" : "h-6 w-6"} strokeWidth={1.8} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold leading-snug text-ink">{m.title}</span>
        <span className="mt-1.5 block"><StatusMateri m={m} /></span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-primary" />
    </Link>
  );
}

export const DaftarMateri = ({ list }: { list: Materi[] }) => (
  <ul className="grid gap-3 lg:grid-cols-2">{list.map((m) => <li key={m.id}><BarisMateri m={m} /></li>)}</ul>
);

/** Untuk bab/kategori yang jumlah materinya sudah direncanakan tetapi judulnya belum diisi semua. */
export async function SisaRencana({ sisa, kartu }: { sisa: number; kartu?: boolean }) {
  const t = await getTranslations("tools");
  if (sisa <= 0) return null;
  return <p className={cn("text-[13px] text-ink-500", kartu ? "rounded-[20px] border border-dashed border-slate-300 bg-white p-5 text-center" : "py-3")}>{t("smClass.titlesLater", { count: sisa })}</p>;
}

/** Label isi menu, mis. "7 bab • 25 materi". Label yang diisi admin didahulukan. */
export async function labelMenu(m: Menu) {
  const t = await getTranslations("tools");
  if (m.badge) return m.badge;
  if (m.layout === "EBOOK") return t("smClass.badgeEbook");
  if (m.layout === "FAQ") return t("smClass.badgeFaq");
  if (m.layout === "GUIDE") return t("smClass.badgeGuide");
  const bagian = m.bagian.filter((b) => !b.isReference).length, materi = m.rencana ? t("smClass.countMateri", { count: m.rencana }) : null;
  if (m.layout === "LEVEL" && bagian) return t("smClass.countLevel", { count: bagian });
  const awal = bagian && m.layout === "CHAPTER" ? t("smClass.countChapter", { count: bagian }) : bagian && m.layout === "CATEGORY" ? t("smClass.countCategory", { count: bagian }) : null;
  return [awal, materi].filter(Boolean).join(" • ") || t("smClass.comingSoon");
}
