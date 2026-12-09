"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Mobile: tombol "Analitik Dashboard" membuka lembar layar penuh berisi data analitik saja.
 * Desktop (lg+): analitik tampil langsung di halaman seperti biasa.
 */
export function AnalyticsSheet({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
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
      <div className={open
        ? "app-backdrop fixed inset-0 z-[60] overflow-y-auto overscroll-contain lg:static lg:z-auto lg:overflow-visible lg:bg-none"
        : "hidden lg:block"}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200/70 bg-white/80 px-4 py-3 backdrop-blur-xl lg:hidden">
          <h2 className="text-base font-semibold text-ink">Analitik Dashboard</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-ink-700 active:scale-95"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-4 pb-10 lg:p-0">{children}</div>
      </div>
    </>
  );
}
