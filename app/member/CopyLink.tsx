"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";

const ID_LABELS = { copy: "Salin", copied: "Tersalin", aria: "Salin link", prompt: "Salin link referral:" };

/**
 * Label tombol sesuai bahasa portal member. Komponen ini juga dipakai panel admin (tanpa NextIntlClientProvider):
 * di sana hook i18n melempar error, jadi kembali ke teks Indonesia. Tiap instance selalu berada di dalam atau di luar
 * provider yang sama, sehingga urutan hook tetap konsisten antar render.
 */
function useLabels() {
  try {
    const t = useTranslations("dashboard.misc");
    const tc = useTranslations("common");
    return { copy: tc("copy"), copied: tc("copied"), aria: t("copyLinkAria"), prompt: t("copyLinkPrompt") };
  } catch {
    return ID_LABELS;
  }
}

export function CopyLink({ path, compact, solid }: { path: string; compact?: boolean; solid?: boolean }) {
  const L = useLabels();
  const [copied, setCopied] = useState(false);
  const full = () => (typeof window !== "undefined" ? window.location.origin : "") + path;
  async function copy() {
    try {
      await navigator.clipboard.writeText(full());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt(L.prompt, full());
    }
  }
  return (
    <button type="button" onClick={copy} aria-label={L.aria} className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full text-xs font-medium transition active:scale-95 ${solid ? "h-9 border border-primary bg-primary px-4 font-semibold text-white hover:bg-primary-700" : "h-8 border border-slate-200 bg-white text-ink-700 hover:bg-slate-50"} ${compact ? "w-8 sm:w-auto sm:px-3.5" : "px-3.5"}`}>
      {copied ? <Check className={`h-3.5 w-3.5 ${solid ? "text-white" : "text-emerald-600"}`} /> : <Copy className="h-3.5 w-3.5" />}
      <span className={compact ? "hidden sm:inline" : ""}>{copied ? L.copied : L.copy}</span>
    </button>
  );
}
