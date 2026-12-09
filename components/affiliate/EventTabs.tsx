"use client";

import { useState, type ReactNode } from "react";

export type EventTab = { key: string; label: string; badge?: number; node: ReactNode };

/** Tab pill untuk mengelompokkan isi halaman detail event (panel dirender dari server). */
export function EventTabs({ tabs, initial }: { tabs: EventTab[]; initial?: string }) {
  const [active, setActive] = useState(initial ?? tabs[0]?.key);
  const cur = tabs.find((t) => t.key === active) ?? tabs[0];
  return (
    <div className="space-y-3">
      <div role="tablist" className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {tabs.map((t) => {
          const on = t.key === cur.key;
          return (
            <button
              key={t.key} role="tab" aria-selected={on} onClick={() => setActive(t.key)}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition ${on ? "bg-primary text-white shadow-soft" : "border border-slate-200/80 bg-white/80 text-ink-700 hover:bg-white"}`}
            >
              {t.label}
              {t.badge ? <span className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] ${on ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"}`}>{t.badge}</span> : null}
            </button>
          );
        })}
      </div>
      <div>{cur.node}</div>
    </div>
  );
}
