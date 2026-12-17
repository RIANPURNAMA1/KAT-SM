"use client";

import { useEffect } from "react";
import { Rocket, X } from "lucide-react";
import { useTranslations } from "next-intl";

/** Popup "Coming soon" generik. `text` boleh berisi JSX; `onClose` dipanggil dari tombol, X, klik latar, atau Esc. */
export function ComingSoonDialog({ text, onClose }: { text: React.ReactNode; onClose: () => void }) {
  const t = useTranslations("dashboard.comingSoon");
  const tc = useTranslations("common");
  useEffect(() => {
    const on = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-900/55 p-5" role="dialog" aria-modal="true" aria-label={t("title")} onClick={onClose}>
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-soft" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label={tc("close")} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-amber-600"><Rocket className="h-7 w-7" /></span>
        <h3 className="mt-4 text-lg font-bold text-slate-900">{t("title")}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{text}</p>
        <button type="button" onClick={onClose} className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-white active:scale-[.98]">{t("ok")}</button>
      </div>
    </div>
  );
}
