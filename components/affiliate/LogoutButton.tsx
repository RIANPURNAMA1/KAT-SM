"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

/** Tombol keluar dengan dialog konfirmasi (Batal / Ya, keluar) sebelum POST ke endpoint logout. */
export function LogoutButton() {
  const t = useTranslations("nav.logout");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, busy]);

  return (
    <>
      <form ref={formRef} action="/api/auth/affiliate-logout" method="post" />
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-600 transition hover:bg-rose-100 active:scale-[.98]">
        <LogOut className="h-4 w-4" strokeWidth={2.1} /> {t("button")}
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-900/50 p-5 backdrop-blur-sm" onClick={() => !busy && setOpen(false)} role="presentation">
          <div role="alertdialog" aria-modal="true" aria-labelledby="logout-title" onClick={(e) => e.stopPropagation()} className="rv-pop w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-rose-50 text-rose-500"><LogOut className="h-6 w-6" /></span>
            <h3 id="logout-title" className="mt-4 text-lg font-bold text-ink">{t("title")}</h3>
            <p className="mt-1.5 text-sm text-ink-500">{t("text")}</p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button type="button" autoFocus disabled={busy} onClick={() => setOpen(false)} className="h-11 rounded-full border border-slate-200 bg-white text-sm font-semibold text-ink-700 hover:bg-slate-50 active:scale-95 disabled:opacity-60">{tc("cancel")}</button>
              <button type="button" disabled={busy} onClick={() => { setBusy(true); formRef.current?.submit(); }} className="h-11 rounded-full bg-rose-500 text-sm font-semibold text-white shadow-[0_8px_18px_-8px_rgba(244,63,94,.8)] hover:bg-rose-600 active:scale-95 disabled:opacity-60">{busy ? t("busy") : t("confirm")}</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
