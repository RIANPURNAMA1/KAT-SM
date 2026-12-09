"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { PERIOD_LABELS, type PeriodKey } from "@/lib/period";
import { cn } from "@/lib/utils";

/** DASH-015: filter periode — dipakai di dashboard & semua laporan. */
export function PeriodFilter({ label, defaultKey = "month" }: { label: string; defaultKey?: PeriodKey }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const current = (sp.get("period") as PeriodKey) || defaultKey;
  const [from, setFrom] = useState(sp.get("from") ?? "");
  const [to, setTo] = useState(sp.get("to") ?? "");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const go = (key: PeriodKey, f?: string, t?: string) => {
    const u = new URLSearchParams(sp.toString());
    u.set("period", key);
    u.delete("page");
    if (key === "custom") { u.set("from", f ?? ""); u.set("to", t ?? ""); } else { u.delete("from"); u.delete("to"); }
    router.push(`${path}?${u.toString()}`);
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 text-sm font-medium text-ink-700 hover:border-slate-300">
        <CalendarDays className="h-4 w-4 text-slate-500" />
        <span className="whitespace-nowrap">{label}</span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-64 rounded-md border border-slate-200 bg-white p-2 shadow-soft">
          {(Object.keys(PERIOD_LABELS) as PeriodKey[]).filter((k) => k !== "custom").map((k) => (
            <button key={k} onClick={() => go(k)} className={cn("block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50", current === k && "bg-primary font-semibold text-white hover:bg-primary")}>
              {PERIOD_LABELS[k]}
            </button>
          ))}
          <div className="mt-1 border-t border-slate-100 p-2">
            <p className="mb-1.5 text-xs font-semibold text-slate-500">Custom date range</p>
            <div className="flex gap-1.5">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs" />
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs" />
            </div>
            <button disabled={!from || !to} onClick={() => go("custom", from, to)} className="mt-2 h-9 w-full rounded-full bg-primary text-xs font-semibold text-white disabled:opacity-40">Terapkan</button>
          </div>
        </div>
      )}
    </div>
  );
}
