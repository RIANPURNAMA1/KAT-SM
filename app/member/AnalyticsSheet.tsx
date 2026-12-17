"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Mobile: tombol "Analitik Dashboard" membuka lembar layar penuh berisi data analitik saja.
 * Desktop (lg+): analitik tampil langsung di halaman seperti biasa.
 *
 * Lembar mobile dirender lewat portal ke <body>: <main> memakai animasi transform, dan elemen `fixed`
 * di dalam elemen ber-transform menempel ke elemen itu (bukan ke layar), sehingga dulu ada margin.
 */
export function AnalyticsSheet({ children }: { children: ReactNode }) {
  const t = useTranslations("dashboard.analytics");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const o = () => setOpen(true);
    window.addEventListener("open-analytics", o);
    return () => window.removeEventListener("open-analytics", o);
  }, []);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", k); };
  }, [open]);

  return (
    <>
      {/* Desktop: tampil di halaman */}
      <div className="hidden lg:block">{children}</div>
      {/* Mobile: layar penuh, menutupi header & bottom nav */}
      {open && mounted && createPortal(
        <div role="dialog" aria-modal="true" aria-label={t("title")} className="app-backdrop fixed inset-0 z-[100] overflow-y-auto overscroll-contain lg:hidden">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200/70 bg-white/80 px-4 pb-3 pt-[calc(.75rem+env(safe-area-inset-top))] backdrop-blur-xl">
            <h2 className="text-base font-semibold text-ink">{t("title")}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={tc("close")} className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-ink-700 active:scale-95"><X className="h-4 w-4" /></button>
          </div>
          <div className="p-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">{children}</div>
        </div>,
        // Pembungkus layout portal (membawa font Cal Sans & tidak ber-transform); cadangan: <body>.
        document.querySelector<HTMLElement>("[data-portal-root]") ?? document.body,
      )}
    </>
  );
}
