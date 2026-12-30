"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";

/** `id` = kunci terjemahan di nav.search.features; `label`/`hint` = teks Indonesia (cadangan). `keys` berisi kata kunci ID + EN. */
export type F = { id: string; label: string; href: string; hint: string; keys: string };
export const FEATURES: F[] = [
  { id: "dashboard", label: "Dashboard", href: "/member", hint: "Ringkasan performa", keys: "beranda home ringkasan data join saldo overview summary balance" },
  { id: "program", label: "Program", href: "/member/program", hint: "BDK, AJS dan program lain", keys: "bdk ajs bisnis korea akademi jadi sajang leads komisi programs business commission" },
  { id: "tracking", label: "Tracking Peserta", href: "/member/program/BDK", hint: "Tahap tiap pendaftar BDK", keys: "pendaftar peserta bayar video posisi jadwal bp konsultasi participant tracking registrant sign-up payment schedule consultation stage" },
  { id: "events", label: "Event Mendunia", href: "/member/events", hint: "Jual tiket event", keys: "tiket seminar acara margin ticket tickets events sell" },
  { id: "tools", label: "Tools Marketing", href: "/member/tools", hint: "Bahan promosi", keys: "promosi materi marketing tools promotion materials" },
  { id: "bankKonten", label: "Bank Konten", href: "/member/tools/bank-konten", hint: "Gambar & video siap posting", keys: "konten gambar video media sosial content bank image images social media" },
  { id: "amunisi", label: "Amunisi Promosi", href: "/member/tools/amunisi", hint: "Caption & naskah", keys: "caption naskah copywriting promo kit script scripts" },
  { id: "kelas", label: "Kelas Materi", href: "/member/kelas", hint: "Video & file pembelajaran", keys: "belajar kursus video pdf pelajaran learning class course lesson study" },
  { id: "adsReport", label: "Ads Report", href: "/member/laporan-iklan", hint: "Segera hadir", keys: "laporan iklan ads report campaign advertising" },
  { id: "links", label: "Link Promosi Saya", href: "/member/program", hint: "Salin link per program/event", keys: "link referral salin utm promo links copy affiliate" },
  { id: "saldo", label: "Saldo", href: "/member", hint: "Saldo iklan & event", keys: "komisi margin uang balance commission money earnings" },
  { id: "profile", label: "Profil Saya", href: "/member/profil", hint: "Foto, data, ganti password", keys: "akun password foto my profile account photo" },
  { id: "settings", label: "Pengaturan", href: "/member/pengaturan", hint: "Notifikasi WhatsApp pendaftar", keys: "setting setelan notifikasi whatsapp wa pemberitahuan settings notifications language bahasa english" },
  { id: "tutorial", label: "Tutorial Affiliate", href: "/member/bantuan/tutorial", hint: "Cara ambil & bagikan link", keys: "tutorial cara panduan mulai pemula link affiliate afiliasi referral how to guide start beginner" },
  { id: "help", label: "Bantuan", href: "/member/bantuan", hint: "Penjelasan semua fitur", keys: "help panduan faq tanya guide support question" },
];

/** Kolom cari fitur ala referensi: ketik lalu pilih, atau Enter untuk hasil teratas. */
export function FeatureSearch({ className = "", variant }: { className?: string; variant?: "band" | "pill" }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const t = useTranslations("nav.search");
  const label = (f: F) => t(`features.${f.id}.label`);
  const hint = (f: F) => t(`features.${f.id}.hint`);
  const box = useRef<HTMLDivElement>(null);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return FEATURES.filter((f) => `${label(f)} ${hint(f)} ${f.label} ${f.hint} ${f.keys}`.toLowerCase().includes(s)).slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, t]);
  const go = (href: string) => { setOpen(false); setQ(""); router.push(href); };

  return (
    <div ref={box} className={`relative ${className}`} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <form onSubmit={(e) => { e.preventDefault(); if (results[0]) go(results[0].href); }} role="search">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-500" />
        <input
          value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          placeholder={t("placeholder")} aria-label={t("ariaLabel")}
          className={`ph-plain h-12 w-full border border-transparent pl-11 pr-10 text-[14px] font-medium outline-none placeholder:font-normal placeholder:text-ink-500 ${variant === "band" ? "rounded-2xl !bg-white shadow-[0_8px_20px_-10px_rgba(0,0,0,.35)]" : variant === "pill" ? "h-[50px] rounded-2xl !border-[#E6EBF5] !bg-white text-[13.5px] shadow-[0_6px_16px_-12px_rgba(15,23,42,.3)] focus:!border-primary focus:ring-4 focus:ring-primary/10" : "rounded-full"}`}
        />
        {q && <button type="button" onClick={() => { setQ(""); setOpen(false); }} aria-label={t("clear")} className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full bg-slate-200/70 text-ink-700"><X className="h-3.5 w-3.5" /></button>}
      </form>
      {open && q.trim() && (
        <ul className="absolute inset-x-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-soft">
          {results.length === 0 && <li className="px-3 py-3 text-center text-xs text-ink-500">{t.rich("notFound", { link: (c) => <Link href="/member/bantuan" className="font-semibold text-primary">{c}</Link> })}</li>}
          {results.map((f) => (
            <li key={f.id}>
              <Link href={f.href} onClick={() => go(f.href)} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-50">
                <span className="min-w-0"><span className="block truncate text-[13px] font-semibold text-ink">{label(f)}</span><span className="block truncate text-[11px] text-ink-500">{hint(f)}</span></span>
                <span className="text-xs text-ink-500">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
