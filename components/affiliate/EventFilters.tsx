"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";

/** Pencarian live + filter kategori: URL diperbarui otomatis (kata kunci ditunda 350ms), tanpa tombol cari. */
export function EventFilters({ q: q0, cat: cat0, categories }: { q: string; cat: string; categories: { key: string; label: string }[] }) {
  const t = useTranslations("events.filters");
  const tc = useTranslations("common");
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(q0);
  const [cat, setCat] = useState(cat0);
  const first = useRef(true);

  useEffect(() => {
    // Lewati render pertama agar tidak menavigasi tanpa perubahan.
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      const u = new URLSearchParams();
      if (q.trim()) u.set("q", q.trim());
      if (cat) u.set("kategori", cat);
      const qs = u.toString();
      start(() => router.replace(qs ? `${path}?${qs}` : path, { scroll: false }));
    }, 350);
    return () => clearTimeout(t);
  }, [q, cat, path, router]);

  const chip = (on: boolean) => `shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition max-lg:h-8 max-lg:py-0 max-lg:text-[12px] max-lg:font-medium ${on ? "border-transparent logo-grad-bar text-white" : "border-slate-300/70 bg-white/60 text-ink-700 hover:bg-white max-lg:border-slate-200/80 max-lg:bg-white"}`;
  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-500" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("placeholder")} aria-label={t("searchAria")}
          className="h-12 w-full rounded-full border border-slate-300/70 bg-white/60 pl-11 pr-11 text-sm text-ink outline-none placeholder:text-ink-500 focus:bg-white focus:ring-4 focus:ring-white/70 max-lg:rounded-2xl max-lg:border-slate-200/80 max-lg:bg-white max-lg:text-[14px] max-lg:shadow-[0_6px_16px_-12px_rgba(15,23,42,.3)] max-lg:focus:border-primary max-lg:focus:ring-primary/10"
        />
        {pending && <Loader2 className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-ink-500" />}
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] max-lg:-mx-4 max-lg:px-4" role="group" aria-label={t("categoryAria")}>
        <button type="button" onClick={() => setCat("")} className={chip(!cat)}>{tc("all")}</button>
        {categories.map((c) => <button key={c.key} type="button" onClick={() => setCat(cat === c.key ? "" : c.key)} className={chip(cat === c.key)}>{c.label}</button>)}
        {(q || cat) && (
          <button type="button" onClick={() => { setQ(""); setCat(""); }} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-slate-300 max-lg:h-8 max-lg:py-0 max-lg:text-[12px]">
            <X className="h-3.5 w-3.5" /> {t("reset")}
          </button>
        )}
      </div>
    </div>
  );
}
