"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trophy, X } from "lucide-react";
import { MainDashboard } from "@/components/affiliate/MainDashboard";
import { useTranslations } from "next-intl";

const DUR = 320; // ms, harus sama dengan durasi transisi di bawah

/** Leaderboard (Main Dashboard) dalam modal layar penuh; dibuka lewat event "toggle-main-dashboard". */
export function MainDashboardPanel() {
  const t = useTranslations("dashboard.leaderboard");
  const tc = useTranslations("common");
  const [mounted, setMounted] = useState(false); // ada di DOM
  const [shown, setShown] = useState(false); // state transisi (masuk/keluar)

  const openRef = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const close = useCallback(() => {
    openRef.current = false;
    setShown(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMounted(false), DUR);
  }, []);

  useEffect(() => {
    const on = () => {
      if (openRef.current) return close();
      openRef.current = true;
      window.clearTimeout(timer.current);
      setMounted(true);
      // Dua frame agar kelas awal sempat ter-render sebelum transisi berjalan
      requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    };
    window.addEventListener("toggle-main-dashboard", on);
    return () => window.removeEventListener("toggle-main-dashboard", on);
  }, [close]);

  // Kunci scroll halaman & tutup dengan Esc selama modal terbuka
  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [mounted, close]);

  if (!mounted) return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("title")}
      className={`lb-modal fixed inset-0 z-[200] flex flex-col bg-[#F5F8FC] transition-[opacity,transform] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
    >
      <header className="logo-grad-bar flex shrink-0 items-center gap-3 px-4 pb-3 pt-[max(env(safe-area-inset-top),.75rem)] text-white shadow-[0_6px_20px_-12px_rgba(15,23,42,.6)]">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15"><Trophy className="h-[18px] w-[18px]" /></span>
        <p className="flex-1 text-[16px] font-bold tracking-tight">{t("title")}</p>
        <button type="button" onClick={close} aria-label={tc("close")} className="grid h-9 w-9 place-items-center rounded-full bg-white/15 transition hover:bg-white/25 active:scale-90">
          <X className="h-[18px] w-[18px]" />
        </button>
      </header>
      <div className="flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(env(safe-area-inset-bottom),1rem)] pt-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <MainDashboard />
        </div>
      </div>
    </div>,
    document.body,
  );
}
