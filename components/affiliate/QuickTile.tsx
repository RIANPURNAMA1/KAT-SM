"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { ComingSoonDialog } from "./ComingSoonDialog";
import { useTranslations } from "next-intl";

/**
 * Ubin "Menu Cepat" (dashboard mobile): kotak ikon dari kaca cair berwarna (GlassButton tinted, warna dari `tone`),
 * label di bawahnya. `soon` → abu + lencana "Soon" + popup Coming soon; `disabled` → redup, tidak bisa diklik.
 */
export function QuickTile({ label, href, external, disabled, soon, tone, children }: { label: string; href: string; external?: boolean; disabled?: boolean; soon?: boolean; tone: string; children: ReactNode }) {
  const t = useTranslations("dashboard");
  const [open, setOpen] = useState(false);
  const body = (
    <>
      <span className="relative">
        <GlassButton asChild material="tinted" pull={false} className={`!h-14 !w-14 !px-0 rounded-2xl ${tone} ${disabled || soon ? "opacity-50" : ""}`}>
          <span aria-hidden>{children}</span>
        </GlassButton>
        {soon && <span className="absolute -right-1.5 -top-1.5 z-10 rounded-full bg-amber-400 px-1.5 py-px text-[8px] font-bold uppercase leading-none text-white shadow-sm">{t("comingSoon.badge")}</span>}
      </span>
      <span className={`line-clamp-2 w-full text-center text-[11px] font-semibold leading-[1.15] ${soon ? "text-slate-400" : "text-ink-700"}`}>{label}</span>
    </>
  );
  const cls = "flex min-w-0 flex-col items-center gap-2";
  if (soon) return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cls}>{body}</button>
      {open && <ComingSoonDialog onClose={() => setOpen(false)} text={t.rich("comingSoon.body", { label, b: (c) => <b className="text-slate-700">{c}</b> })} />}
    </>
  );
  if (disabled) return <span title={t("home.linkNotSet")} className={`${cls} cursor-not-allowed`}>{body}</span>;
  return external
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>
    : <Link href={href} className={cls}>{body}</Link>;
}
