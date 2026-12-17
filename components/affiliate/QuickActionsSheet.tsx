"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Check, ChevronRight, Copy, HelpCircle, Link2, MoreVertical, Settings, Share2, UserRound, X, type LucideIcon } from "lucide-react";

/** Tombol ⋮ di hero dashboard mobile: membuka lembar aksi cepat dari bawah (bagikan link, salin kode, profil, bantuan). */
export function QuickActionsSheet({ code, sharePath, shareLabel }: { code: string | null; sharePath: string | null; shareLabel?: string }) {
  const t = useTranslations("nav.quick");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", k); };
  }, [open]);

  const flash = (key: string) => { setCopied(key); setTimeout(() => setCopied(null), 1800); };
  const copy = async (text: string, key: string) => {
    try { await navigator.clipboard.writeText(text); flash(key); } catch { window.prompt(t("copyPrompt"), text); }
  };
  const share = async () => {
    if (!sharePath) return;
    const url = window.location.origin + sharePath;
    if (navigator.share) {
      try { await navigator.share({ title: shareLabel ?? t("shareTitle"), url }); return; } catch { /* dibatalkan → jatuh ke salin */ }
    }
    copy(url, "share");
  };

  const row = "flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition active:scale-[.98] active:bg-slate-50";
  const Icon = ({ icon: I, tone }: { icon: LucideIcon; tone: string }) => <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tone}`}><I className="h-[18px] w-[18px]" /></span>;
  const Text = ({ title, sub }: { title: string; sub: string }) => (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[13.5px] font-semibold text-slate-900">{title}</span>
      <span className="block truncate text-[11.5px] text-slate-500">{sub}</span>
    </span>
  );

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t("ariaLabel")} aria-haspopup="dialog"
        className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-white active:scale-95">
        <MoreVertical className="h-[18px] w-[18px]" />
      </button>
      {mounted && createPortal(
        <div style={{ fontFamily: "var(--ui-inter), ui-sans-serif, system-ui, sans-serif" }} className={`fixed inset-0 z-[60] lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
          <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-slate-900/40 backdrop-blur-[3px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
          <div role="dialog" aria-label={t("ariaLabel")}
            className={`absolute inset-x-0 bottom-0 rounded-t-[28px] bg-white px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-18px_40px_-20px_rgba(15,23,42,.45)] transition-transform duration-[380ms] ease-[cubic-bezier(.22,1,.36,1)] ${open ? "translate-y-0" : "translate-y-full"}`}>
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-[16px] font-bold tracking-tight text-slate-900">{t("title")}</p>
              <button type="button" onClick={() => setOpen(false)} aria-label={tc("close")} className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500"><X className="h-4 w-4" /></button>
            </div>

            {/* Kode member: kartu gradasi logo dengan tombol salin */}
            {code && (
              <div className="logo-grad-hero mb-2 flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-white">
                <div className="min-w-0">
                  <p className="text-[11px] text-white/75">{t("codeLabel")}</p>
                  <p className="mt-0.5 truncate font-mono text-[18px] font-bold tracking-wide">{code}</p>
                </div>
                <button type="button" onClick={() => copy(code, "code")} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#2A5AAA] active:scale-95">
                  {copied === "code" ? <><Check className="h-3.5 w-3.5" /> {tc("copied")}</> : <><Copy className="h-3.5 w-3.5" /> {tc("copy")}</>}
                </button>
              </div>
            )}

            <div className="space-y-0.5">
              {sharePath && (
                <button type="button" onClick={share} className={row}>
                  <Icon icon={Share2} tone="bg-[#EAF6FE] text-[#1C77C7]" />
                  <Text title={copied === "share" ? t("linkCopied") : t("shareLink")} sub={shareLabel ?? t("shareSub")} />
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </button>
              )}
              <Link href="/member/program" onClick={() => setOpen(false)} className={row}>
                <Icon icon={Link2} tone="bg-violet-50 text-violet-600" />
                <Text title={t("allLinks")} sub={t("allLinksSub")} />
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </Link>
              <Link href="/member/profil" onClick={() => setOpen(false)} className={row}>
                <Icon icon={UserRound} tone="bg-emerald-50 text-emerald-600" />
                <Text title={t("profile")} sub={t("profileSub")} />
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </Link>
              <Link href="/member/pengaturan" onClick={() => setOpen(false)} className={row}>
                <Icon icon={Settings} tone="bg-slate-100 text-slate-600" />
                <Text title={t("settings")} sub={t("settingsSub")} />
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </Link>
              <Link href="/member/bantuan" onClick={() => setOpen(false)} className={row}>
                <Icon icon={HelpCircle} tone="bg-amber-50 text-amber-600" />
                <Text title={t("help")} sub={t("helpSub")} />
                <ChevronRight className="h-4 w-4 text-slate-300" />
              </Link>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
