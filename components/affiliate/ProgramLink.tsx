"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Rocket, X } from "lucide-react";

/** Tautan kartu program. Bila program ditandai "Coming soon" (belum terintegrasi), klik membuka popup, bukan halaman detail. */
export function ProgramLink({ href, comingSoon, name, className, children }: { href: string; comingSoon?: boolean; name: string; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [open]);
  if (!comingSoon) return <Link href={href} className={className}>{children}</Link>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${className ?? ""} w-full text-left`}>{children}</button>
      {open && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-900/55 p-5" role="dialog" aria-modal="true" aria-label="Coming soon" onClick={() => setOpen(false)}>
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-soft" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-amber-600"><Rocket className="h-7 w-7" /></span>
            <h3 className="mt-4 text-lg font-bold text-slate-900">Coming soon</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">Program <b className="text-slate-700">{name}</b> belum tersedia dan masih dalam proses integrasi. Nantikan segera ya!</p>
            <button type="button" onClick={() => setOpen(false)} className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-white active:scale-[.98]">Oke, mengerti</button>
          </div>
        </div>
      )}
    </>
  );
}
