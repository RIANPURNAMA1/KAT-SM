"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyLink({ path, compact, solid }: { path: string; compact?: boolean; solid?: boolean }) {
  const [copied, setCopied] = useState(false);
  const full = () => (typeof window !== "undefined" ? window.location.origin : "") + path;
  async function copy() {
    try {
      await navigator.clipboard.writeText(full());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Salin link referral:", full());
    }
  }
  return (
    <button type="button" onClick={copy} aria-label="Salin link" className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full text-xs font-medium transition active:scale-95 ${solid ? "h-9 border border-primary bg-primary px-4 font-semibold text-white hover:bg-primary-700" : "h-8 border border-slate-200 bg-white text-ink-700 hover:bg-slate-50"} ${compact ? "w-8 sm:w-auto sm:px-3.5" : "px-3.5"}`}>
      {copied ? <Check className={`h-3.5 w-3.5 ${solid ? "text-white" : "text-emerald-600"}`} /> : <Copy className="h-3.5 w-3.5" />}
      <span className={compact ? "hidden sm:inline" : ""}>{copied ? "Tersalin" : "Salin"}</span>
    </button>
  );
}
