"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, Loader2, Search, X } from "lucide-react";

const dateCls = "h-10 w-full rounded-full border border-slate-300/70 bg-white/60 px-3.5 text-sm text-ink outline-none focus:bg-white focus:ring-4 focus:ring-white/70";

/** Pencarian & filter tanggal live: URL diperbarui otomatis (kata kunci ditunda 350ms), tanpa tombol cari. */
export function EventFilters({ q: q0, from: from0, to: to0 }: { q: string; from: string; to: string }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(q0);
  const [from, setFrom] = useState(from0);
  const [to, setTo] = useState(to0);
  const first = useRef(true);
  // Panel tanggal tersembunyi kecuali sudah ada filter tanggal; menutupnya menghapus filter tanggal agar tidak "tersembunyi".
  const [showDates, setShowDates] = useState(!!(from0 || to0));
  const toggleDates = () => {
    if (showDates) { setFrom(""); setTo(""); }
    setShowDates(!showDates);
  };

  useEffect(() => {
    // Lewati render pertama agar tidak menavigasi tanpa perubahan.
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      const u = new URLSearchParams();
      if (q.trim()) u.set("q", q.trim());
      if (from) u.set("from", from);
      if (to) u.set("to", to);
      const qs = u.toString();
      start(() => router.replace(qs ? `${path}?${qs}` : path, { scroll: false }));
    }, 350);
    return () => clearTimeout(t);
  }, [q, from, to, path, router]);

  const active = !!(q || from || to);
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-500" />
          <input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama event atau lokasi..." aria-label="Cari event"
            className="h-12 w-full rounded-full border border-slate-300/70 bg-white/60 pl-11 pr-11 text-sm text-ink outline-none placeholder:text-ink-500 focus:bg-white focus:ring-4 focus:ring-white/70"
          />
          {pending && <Loader2 className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-ink-500" />}
        </div>
        <button
          type="button" onClick={toggleDates} aria-expanded={showDates} aria-label="Cari berdasarkan tanggal" title="Cari berdasarkan tanggal"
          className={`inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border px-3.5 text-sm font-medium transition sm:px-5 ${showDates ? "border-primary bg-primary text-white" : "border-slate-300/70 bg-white/60 text-ink-700 hover:bg-white"}`}
        >
          <CalendarDays className="h-[18px] w-[18px]" strokeWidth={1.8} />
          <span className="hidden sm:inline">Cari berdasarkan tanggal</span>
        </button>
      </div>
      {showDates && <div className="flex flex-wrap items-end gap-2.5">
        <label className="min-w-[130px] flex-1 sm:max-w-[190px]">
          <span className="mb-1 block pl-3 text-[11px] font-medium text-ink-500">Dari tanggal</span>
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={dateCls} />
        </label>
        <label className="min-w-[130px] flex-1 sm:max-w-[190px]">
          <span className="mb-1 block pl-3 text-[11px] font-medium text-ink-500">Sampai tanggal</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={dateCls} />
        </label>
        {active && (
          <button type="button" onClick={() => { setQ(""); setFrom(""); setTo(""); }} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-4 text-sm font-medium text-ink-700 hover:border-slate-300">
            <X className="h-4 w-4" /> Reset
          </button>
        )}
      </div>}
      {!showDates && q && (
        <button type="button" onClick={() => setQ("")} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3 text-xs font-medium text-ink-700 hover:border-slate-300">
          <X className="h-3.5 w-3.5" /> Reset
        </button>
      )}
    </div>
  );
}
