"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Rocket, X } from "lucide-react";
import { useTranslations } from "next-intl";

/** Menu cepat abu-abu: bila diklik muncul popup "Coming soon". `icon` dirender dari server. */
export function ComingSoonTile({ label, icon, tone = "bg-slate-100 text-slate-400", variant }: { label: string; icon: React.ReactNode; tone?: string; variant?: "chip" | "circle" }) {
  const t = useTranslations("dashboard.comingSoon");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Kunci scroll halaman selama popup terbuka.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  return (
    <>
      {variant === "circle" ? (
        <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 flex-col items-center gap-2">
          <span className="btn-3d relative grid h-[52px] w-[52px] place-items-center rounded-full text-slate-400">
            <span className="opacity-60">{icon}</span>
            <span className="absolute -right-1 -top-1 rounded-full bg-amber-400 px-1.5 py-px text-[8px] font-bold uppercase leading-none text-white shadow-sm">{t("badge")}</span>
          </span>
          <span className="line-clamp-2 w-full text-center text-[11px] font-medium leading-[1.2] text-slate-400">{label}</span>
        </button>
      ) : variant === "chip" ? (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#E6EBF5] bg-white pl-2 pr-3.5 text-[12.5px] font-medium text-slate-400 transition active:scale-95">
          <span className="grid h-6 w-6 place-items-center opacity-60 [&_img]:h-[18px] [&_img]:w-[18px] [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
          {label}
          <span className="rounded-full bg-amber-400 px-1.5 py-px text-[8px] font-bold uppercase leading-none text-white">{t("badge")}</span>
        </button>
      ) : (
      <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 flex-col items-center gap-2">
        <span className={`relative grid h-14 w-14 place-items-center !rounded-xl shadow-sm ring-1 ring-black/[0.04] transition active:scale-90 ${tone}`}>
          <span className="opacity-60">{icon}</span>
          <span className="absolute -right-1.5 -top-1.5 rounded-full bg-amber-400 px-1.5 py-px text-[8px] font-bold uppercase leading-none text-white shadow-sm">{t("badge")}</span>
        </span>
        <span className="line-clamp-2 w-full text-center text-[11px] font-semibold leading-[1.15] text-slate-400">{label}</span>
      </button>
      )}
      {open && mounted && createPortal(
        <div className="fixed inset-0 z-[1000] grid h-[100dvh] w-screen place-items-center bg-black/80 p-5 backdrop-blur-[2px]" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label={t("aria", { label })}>
          <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl [animation:page-in_.25s_ease-out]">
            <button type="button" onClick={() => setOpen(false)} aria-label={tc("close")} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary-50 text-primary"><Rocket className="h-6 w-6" /></span>
            <h3 className="mt-3 text-lg font-bold text-slate-900">{t("titleCaps")}</h3>
            <p className="mt-1 text-sm text-slate-500">{t.rich("body", { label, b: (c) => <b className="text-slate-700">{c}</b> })}</p>
            <button type="button" onClick={() => setOpen(false)} className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">{t("ok")}</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
