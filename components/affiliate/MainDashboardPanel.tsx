"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { MainDashboard } from "@/components/affiliate/MainDashboard";

/** Main Dashboard tersembunyi; muncul di halaman ini saat tombol "Main Dashboard" ditekan (event "toggle-main-dashboard"). */
export function MainDashboardPanel() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const on = () => setOpen((o) => !o);
    window.addEventListener("toggle-main-dashboard", on);
    return () => window.removeEventListener("toggle-main-dashboard", on);
  }, []);
  useEffect(() => { if (open) ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [open]);
  if (!open) return null;
  return (
    <section ref={ref} className="scroll-mt-20 rounded-[26px] border border-primary/15 bg-primary-50/50 p-3 [animation:page-in_.3s_ease-out] sm:p-4">
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => setOpen(false)} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-ink-700 shadow-sm active:scale-95"><X className="h-3.5 w-3.5" /> Tutup</button>
      </div>
      <MainDashboard />
    </section>
  );
}
