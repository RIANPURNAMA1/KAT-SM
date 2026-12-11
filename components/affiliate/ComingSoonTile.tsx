"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Rocket, X } from "lucide-react";

/** Menu cepat abu-abu: bila diklik muncul popup "Coming soon". `icon` dirender dari server. */
export function ComingSoonTile({ label, icon, tone = "bg-slate-100 text-slate-400" }: { label: string; icon: React.ReactNode; tone?: string }) {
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
      <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 flex-col items-center gap-2">
        <span className={`relative grid h-14 w-14 place-items-center !rounded-xl shadow-sm ring-1 ring-black/[0.04] transition active:scale-90 ${tone}`}>
          <span className="opacity-60">{icon}</span>
          <span className="absolute -right-1.5 -top-1.5 rounded-full bg-amber-400 px-1.5 py-px text-[8px] font-bold uppercase leading-none text-white shadow-sm">Soon</span>
        </span>
        <span className="line-clamp-2 w-full text-center text-[11px] font-semibold leading-[1.15] text-slate-400">{label}</span>
      </button>
      {open && mounted && createPortal(
        <div className="fixed inset-0 z-[1000] grid h-[100dvh] w-screen place-items-center bg-black/80 p-5 backdrop-blur-[2px]" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label={`${label} segera hadir`}>
          <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl [animation:page-in_.25s_ease-out]">
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary-50 text-primary"><Rocket className="h-6 w-6" /></span>
            <h3 className="mt-3 text-lg font-bold text-slate-900">Coming Soon</h3>
            <p className="mt-1 text-sm text-slate-500"><b className="text-slate-700">{label}</b> segera hadir. Tunggu update berikutnya ya.</p>
            <button type="button" onClick={() => setOpen(false)} className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">Oke, mengerti</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
