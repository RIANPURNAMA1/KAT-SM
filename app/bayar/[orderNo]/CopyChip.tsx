"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyChip({ text, label = "Salin" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-primary hover:text-primary"
    >
      {done ? <><Check className="h-3.5 w-3.5 text-emerald-600" /> Tersalin</> : <><Copy className="h-3.5 w-3.5" /> {label}</>}
    </button>
  );
}
