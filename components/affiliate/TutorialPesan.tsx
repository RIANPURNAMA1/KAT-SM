"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { CopyText } from "@/app/member/CopyText";

/** Contoh pesan promosi yang sudah berisi link member; bisa disalin atau langsung dikirim lewat WhatsApp. */
export function TutorialPesan({ path, program }: { path: string; program: string }) {
  const t = useTranslations("help.tutorial.message");
  // Domain diambil dari alamat yang sedang dibuka, sama seperti tombol Salin link.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const text = t("text", { program, link: origin + path });
  return (
    <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3">
      <p className="text-xs font-semibold text-ink-700">{t("title")}</p>
      <p className="mt-1.5 whitespace-pre-line break-words text-[13px] leading-relaxed text-ink-700">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyText text={text} label={t("copy")} />
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"><Send className="h-3.5 w-3.5" /> {t("wa")}</a>
      </div>
    </div>
  );
}
