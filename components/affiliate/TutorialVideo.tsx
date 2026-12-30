"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";

// Detik mulai tiap bagian di public/tutorial/tutorial-member.mp4. Perbarui bila videonya diganti.
const CHAPTERS = [
  { id: "dashboard", at: 0.3 },
  { id: "class", at: 78.7 },
  { id: "program", at: 104.6 },
  { id: "event", at: 179.6 },
  { id: "proposal", at: 256.1 },
  { id: "committee", at: 328.1 },
  { id: "tools", at: 387.0 },
  { id: "account", at: 410.5 },
] as const;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Video tutorial semua fitur member, dengan tombol untuk lompat ke bagian tertentu. */
export function TutorialVideo() {
  const t = useTranslations("help.tutorial.video");
  const ref = useRef<HTMLVideoElement>(null);
  const jump = (at: number) => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = at;
    v.play().catch(() => {});
    v.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  return (
    <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
      <video ref={ref} controls playsInline preload="none" poster="/tutorial/tutorial-member.jpg" src="/tutorial/tutorial-member.mp4" aria-label={t("title")} className="mx-auto aspect-[9/16] w-full max-w-[320px] shrink-0 rounded-2xl bg-[#0E3A66]" />
      <div className="min-w-0 flex-1">
        <h3 className="text-[13px] font-semibold text-ink">{t("chaptersTitle")}</h3>
        <ol className="mt-1 divide-y divide-slate-100">
          {CHAPTERS.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => jump(c.at)} className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-[13px] text-ink-700 hover:text-primary">
                <span>{t(`chapters.${c.id}`)}</span>
                <span className="shrink-0 tabular-nums text-xs text-ink-500">{clock(c.at)}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
