"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PlayCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Popup untuk member yang belum menyelesaikan video selamat datang: muncul setiap kali dashboard dibuka
 * (dirender server hanya selama video belum selesai); tombol mengarah ke halaman SM-Class.
 */
export function NewMemberPopup({ name, href }: { name: string; href: string }) {
  const t = useTranslations("nav.newMember");
  const tc = useTranslations("common");
  const [show, setShow] = useState(true);
  const close = () => setShow(false);
  useEffect(() => {
    if (!show) return;
    const on = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-gradient-to-t from-primary-700/55 via-slate-900/35 to-slate-900/25 p-5 backdrop-blur-[8px]" role="dialog" aria-modal="true" aria-label={t("ariaLabel")} onClick={close}>
      <div className="glass-panel relative w-full max-w-sm overflow-hidden rounded-[32px] p-6 text-center" onClick={(e) => e.stopPropagation()}>
        {/* Cahaya warna di balik kaca */}
        <span className="pointer-events-none absolute -right-12 -top-14 h-44 w-44 rounded-full bg-sky-300/50 blur-2xl" />
        <span className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-primary/30 blur-2xl" />
        <button type="button" onClick={close} aria-label={tc("close")} className="glass-tile absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full text-ink-700"><X className="h-4 w-4" /></button>
        <span className="relative mx-auto grid h-[68px] w-[68px] place-items-center rounded-full bg-gradient-to-br from-primary to-brand-400 text-white shadow-[0_14px_28px_-10px_rgba(2,91,149,.85)] ring-4 ring-white/60"><PlayCircle className="h-9 w-9" strokeWidth={1.7} /></span>
        <p className="relative mt-4 text-[11px] font-bold uppercase tracking-[.2em] text-primary">{t("brand")}</p>
        <h3 className="relative mt-1 text-xl font-bold leading-snug text-ink">{t("title", { name })}</h3>
        <p className="relative mt-2 text-sm leading-relaxed text-ink-700">{t.rich("text", { b: (c) => <b className="text-ink">{c}</b> })}</p>
        <Link href={href} onClick={close} className="relative mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-primary via-primary to-brand-400 text-sm font-semibold text-white shadow-[0_14px_26px_-12px_rgba(2,91,149,.9),inset_0_1px_0_rgba(255,255,255,.35)] active:scale-[.98]">
          <PlayCircle className="h-[18px] w-[18px]" /> {t("cta")}
        </Link>
        <button type="button" onClick={close} className="glass-tile relative mt-2.5 h-11 w-full rounded-2xl text-sm font-semibold text-ink-700 active:scale-[.98]">{t("later")}</button>
      </div>
    </div>
  );
}
