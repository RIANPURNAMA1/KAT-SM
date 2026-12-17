"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { VideoPlayer } from "./VideoPlayer";

type Props = { videoId: number; kind: "youtube" | "file" | "embed"; url: string; youtubeId?: string; title: string; children: ReactNode };

/** Baris video yang sudah selesai: bisa diklik untuk menonton ulang di modal (tidak mengubah progres). */
export function VideoReplay({ children, title, ...player }: Props) {
  const t = useTranslations("tools");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t("video.rewatch", { title })} className="flex w-full items-center gap-3 rounded-2xl text-left transition active:scale-[.99]">
        {children}
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label={title}>
          <div className="w-full max-w-3xl rounded-t-3xl bg-white p-4 shadow-soft sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-sm font-semibold text-ink">{title}</p>
              <button type="button" onClick={() => setOpen(false)} aria-label={tc("close")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-ink-700"><X className="h-4 w-4" /></button>
            </div>
            <VideoPlayer {...player} title={title} replay />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
