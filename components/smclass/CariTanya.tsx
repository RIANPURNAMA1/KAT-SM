"use client";

import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

/** Pencarian dan filter kategori FQA. Baris dirender server; di sini hanya disaring. */
export function CariTanya({ kategori, list }: { kategori: { id: number; title: string }[]; list: { id: number; title: string; sectionId: number | null; baris: ReactNode }[] }) {
  const t = useTranslations("tools.smClass");
  const [kata, setKata] = useState("");
  const [pilih, setPilih] = useState<number | null>(null);
  const q = kata.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const tampil = list.filter((x) => (pilih === null || x.sectionId === pilih) && q.every((w) => x.title.toLowerCase().includes(w)));
  return (
    <div className="space-y-4">
      <label className="flex h-11 items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3.5 shadow-card focus-within:border-primary">
        <Search className="h-5 w-5 shrink-0 text-primary" />
        <input type="search" value={kata} onChange={(e) => setKata(e.target.value)} placeholder={t("searchQuestion")} aria-label={t("searchQuestion")} className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-slate-400" />
      </label>
      {kategori.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {[{ id: null, title: t("all") }, ...kategori].map((k) => (
            <button key={k.id ?? 0} type="button" aria-pressed={pilih === k.id} onClick={() => setPilih(k.id)} className={`h-10 shrink-0 rounded-full px-4 text-[13px] font-semibold transition ${pilih === k.id ? "bg-primary text-white" : "bg-brand-50 text-brand-600"}`}>{k.title}</button>
          ))}
        </div>
      )}
      <h2 className="text-[16px] font-bold tracking-tight text-ink sm:text-[17px]">{t("questions")}</h2>
      {tampil.length ? <ul className="grid gap-3 lg:grid-cols-2">{tampil.map((x) => <li key={x.id}>{x.baris}</li>)}</ul>
        : <p className="rounded-[18px] border border-dashed border-slate-300 bg-white p-6 text-center text-[13px] text-ink-500">{list.length ? t("notFound") : t("listLater")}</p>}
    </div>
  );
}
