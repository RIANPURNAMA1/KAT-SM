"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, BellOff, CalendarCheck, CalendarDays, CheckCheck, Coins, RefreshCw, Ticket, UserPlus, UserRoundCheck, UserRoundX, Users, Wallet, X, type LucideIcon } from "lucide-react";
import type { MemberNotif, MemberNotifKind } from "@/lib/services/member-notif";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@/i18n/config";

const GAYA: Record<MemberNotifKind, { icon: LucideIcon; tone: string }> = {
  lead: { icon: UserPlus, tone: "bg-sky-100 text-sky-600" },
  bp_jadwal: { icon: CalendarCheck, tone: "bg-indigo-100 text-indigo-600" },
  bp_hadir: { icon: UserRoundCheck, tone: "bg-emerald-100 text-emerald-600" },
  bp_absen: { icon: UserRoundX, tone: "bg-amber-100 text-amber-600" },
  komisi: { icon: Coins, tone: "bg-yellow-100 text-yellow-700" },
  komisi_batal: { icon: Coins, tone: "bg-rose-100 text-rose-600" },
  tiket: { icon: Ticket, tone: "bg-fuchsia-100 text-fuchsia-600" },
  klaim: { icon: Wallet, tone: "bg-teal-100 text-teal-600" },
  event: { icon: CalendarDays, tone: "bg-rose-100 text-rose-500" },
  panitia: { icon: Users, tone: "bg-sky-100 text-sky-600" },
};

const POLL_MS = 90_000;

type TBell = ReturnType<typeof useTranslations>;
function relatif(iso: string, t: TBell, locale: string) {
  const d = (Date.now() - Date.parse(iso)) / 1000;
  if (d < 60) return t("justNow");
  if (d < 3600) return t("minutesAgo", { n: Math.floor(d / 60) });
  if (d < 86400) return t("hoursAgo", { n: Math.floor(d / 3600) });
  if (d < 7 * 86400) return t("daysAgo", { n: Math.floor(d / 86400) });
  return new Date(iso).toLocaleDateString(intlLocale(locale), { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });
}
/** Kunci grup: "today" | "yesterday" (common) atau "earlier" (nav.bell). */
function grup(iso: string) {
  const f = (t: Date) => t.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const hari = f(new Date(iso)), kini = new Date();
  if (hari === f(kini)) return "today";
  if (hari === f(new Date(kini.getTime() - 864e5))) return "yesterday";
  return "earlier";
}

/**
 * Lonceng notifikasi di header portal member. Data dari /api/member/notifications (diperbarui berkala);
 * status dibaca disimpan per member di localStorage. Mobile: bottom sheet; desktop: panel melayang di kanan atas.
 */
export function NotificationBell({ storageKey, variant = "glass", className }: { storageKey: string; variant?: "glass" | "plain"; className?: string }) {
  const t = useTranslations("nav.bell");
  const tc = useTranslations("common");
  const locale = useLocale();
  const judulGrup = (g: string) => (g === "earlier" ? t("earlier") : tc(g as "today" | "yesterday"));
  const kunci = `katsm_notif_seen_${storageKey}`;
  const [items, setItems] = useState<MemberNotif[] | null>(null);
  const [gagal, setGagal] = useState(false);
  const [muat, setMuat] = useState(false);
  const [seen, setSeen] = useState(0); // waktu terakhir dibaca (ms)
  const [open, setOpen] = useState(false);
  const [keluar, setKeluar] = useState(false);
  const [tab, setTab] = useState<"semua" | "baru">("semua");
  const seenSaatBuka = useRef(0); // highlight "baru" tetap tampil selama panel terbuka

  useEffect(() => {
    const v = Number(localStorage.getItem(kunci) ?? 0);
    setSeen(Number.isFinite(v) ? v : 0);
  }, [kunci]);

  const ambil = useCallback(async () => {
    setMuat(true);
    try {
      const r = await fetch("/api/member/notifications", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as { items: MemberNotif[] };
      setItems(j.items);
      setGagal(false);
    } catch {
      setGagal(true);
    } finally {
      setMuat(false);
    }
  }, []);

  useEffect(() => {
    ambil();
    const t = window.setInterval(() => document.visibilityState === "visible" && ambil(), POLL_MS);
    const onVis = () => document.visibilityState === "visible" && ambil();
    document.addEventListener("visibilitychange", onVis);
    return () => { window.clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [ambil]);

  const tandaiDibaca = useCallback(() => {
    const now = Date.now();
    localStorage.setItem(kunci, String(now));
    setSeen(now);
  }, [kunci]);

  const buka = () => {
    seenSaatBuka.current = seen;
    setKeluar(false);
    setOpen(true);
    setTab("semua");
    ambil();
    tandaiDibaca(); // badge hilang saat panel dibuka
  };
  const tutup = useCallback(() => {
    setKeluar(true);
    window.setTimeout(() => { setOpen(false); setKeluar(false); }, 280);
  }, []);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && tutup();
    window.addEventListener("keydown", k);
    const ov = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ov; };
  }, [open, tutup]);

  const belum = (items ?? []).filter((n) => Date.parse(n.at) > seen).length;
  const baru = (n: MemberNotif) => Date.parse(n.at) > seenSaatBuka.current;
  const tampil = (items ?? []).filter((n) => tab === "semua" || baru(n));
  const jumlahBaru = (items ?? []).filter(baru).length;
  const grupList: { judul: string; isi: MemberNotif[] }[] = [];
  for (const n of tampil) {
    const g = grup(n.at);
    const last = grupList[grupList.length - 1];
    if (last?.judul === g) last.isi.push(n); else grupList.push({ judul: g, isi: [n] });
  }

  return (
    <>
      <button
        type="button" onClick={buka} aria-label={belum ? t("ariaUnread", { count: belum }) : t("ariaLabel")} aria-haspopup="dialog"
        className={cn(
          "relative grid h-10 w-10 shrink-0 place-items-center rounded-full transition active:scale-95",
          variant === "glass" ? "border border-white/25 bg-white/10 text-white hover:bg-white/20" : "border border-slate-200/80 bg-white text-ink-700 hover:bg-slate-50",
          className,
        )}
      >
        <Bell className={cn("h-[18px] w-[18px]", belum > 0 && "notif-ring")} />
        {belum > 0 && (
          <span className={cn("absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white", variant === "glass" ? "ring-2 ring-white/90" : "ring-2 ring-white")}>
            {belum > 9 ? "9+" : belum}
          </span>
        )}
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-[90] flex items-end justify-center sm:block" role="dialog" aria-modal="true" aria-label={t("ariaLabel")}>
          <div className="sheet-backdrop absolute inset-0 bg-slate-900/45 backdrop-blur-[2px] sm:bg-slate-900/20 sm:backdrop-blur-0" style={{ opacity: keluar ? 0 : 1 }} onMouseDown={tutup} aria-hidden="true" />
          <div
            className="sheet-panel relative flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.35)] sm:absolute sm:right-4 sm:top-[4.25rem] sm:max-h-[min(640px,calc(100vh-6rem))] sm:w-[400px] sm:origin-top-right sm:rounded-3xl sm:shadow-[0_24px_60px_-20px_rgba(15,23,42,.45)] sm:ring-1 sm:ring-slate-200"
            style={keluar ? (window.matchMedia("(min-width: 640px)").matches ? { opacity: 0, transform: "translate3d(0,-8px,0) scale(.97)" } : { transform: "translate3d(0,100%,0)" }) : undefined}
          >
            {/* Header */}
            <div className="border-b border-slate-100 px-5 pb-3 pt-2.5 sm:pt-4">
              <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
              <div className="flex items-center gap-2">
                <h3 className="flex-1 text-lg font-bold tracking-tight text-ink">{t("title")}</h3>
                <button type="button" onClick={ambil} aria-label={t("refresh")} className="grid h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 active:scale-90">
                  <RefreshCw className={cn("h-4 w-4", muat && "animate-spin")} />
                </button>
                <button type="button" onClick={tutup} aria-label={tc("close")} className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 active:scale-90">
                  <X className="h-[18px] w-[18px]" />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2">
                {(["semua", "baru"] as const).map((k) => (
                  <button key={k} type="button" onClick={() => setTab(k)}
                    className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition", tab === k ? "bg-primary text-white shadow-sm" : "bg-slate-100 text-ink-700 hover:bg-slate-200")}>
                    {k === "semua" ? tc("all") : t("tabNew")}
                    {k === "baru" && jumlahBaru > 0 && <span className={cn("ml-1.5 rounded-full px-1.5 text-[11px]", tab === k ? "bg-white/25" : "bg-rose-500 text-white")}>{jumlahBaru}</span>}
                  </button>
                ))}
                {jumlahBaru > 0 && (
                  <button type="button" onClick={() => { seenSaatBuka.current = Date.now(); tandaiDibaca(); setTab("semua"); }}
                    className="ml-auto inline-flex items-center gap-1 text-[12.5px] font-semibold text-primary hover:underline">
                    <CheckCheck className="h-4 w-4" /> {t("markRead")}
                  </button>
                )}
              </div>
            </div>

            {/* Isi */}
            <div className="flex-1 overflow-y-auto overscroll-contain pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-2">
              {items === null ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex animate-pulse gap-3">
                      <div className="h-10 w-10 rounded-2xl bg-slate-100" />
                      <div className="flex-1 space-y-2 py-1"><div className="h-3 w-1/2 rounded bg-slate-100" /><div className="h-3 w-5/6 rounded bg-slate-100" /></div>
                    </div>
                  ))}
                </div>
              ) : tampil.length === 0 ? (
                <div className="px-8 py-14 text-center">
                  <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-slate-100 text-slate-400"><BellOff className="h-7 w-7" /></span>
                  <p className="mt-4 text-[15px] font-semibold text-ink">{gagal ? t("errorTitle") : tab === "baru" ? t("allRead") : t("empty")}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-500">
                    {gagal ? t("errorHint") : t("emptyHint")}
                  </p>
                </div>
              ) : (
                <div className="sheet-items">
                  {grupList.map((g) => (
                    <section key={g.judul}>
                      <p className="sticky top-0 z-[1] bg-white/95 px-5 pb-1.5 pt-3 text-[11px] font-bold uppercase tracking-wider text-ink-500 backdrop-blur">{judulGrup(g.judul)}</p>
                      <ul className="px-2">
                        {g.isi.map((n) => {
                          const s = GAYA[n.kind] ?? GAYA.event;
                          const isNew = baru(n);
                          const body = (
                            <>
                              <span className={cn("relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl", s.tone)}><s.icon className="h-[18px] w-[18px]" /></span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-start gap-2">
                                  <span className={cn("flex-1 text-[14px] leading-snug text-ink sm:text-[13.5px]", isNew ? "font-bold" : "font-semibold")}>{n.title}</span>
                                  <span className="shrink-0 pt-0.5 text-[11px] text-ink-500">{relatif(n.at, t, locale)}</span>
                                </span>
                                <span className="mt-0.5 block text-[13px] leading-snug text-ink-700 sm:text-[12.5px]">{n.message}</span>
                              </span>
                              {isNew && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label={t("newDot")} />}
                            </>
                          );
                          const cls = cn("flex items-start gap-3 rounded-2xl px-3 py-3 transition active:scale-[.99]", isNew ? "bg-primary-50/70 hover:bg-primary-50" : "hover:bg-slate-50");
                          return (
                            <li key={n.id}>
                              {n.href ? <Link href={n.href} onClick={tutup} className={cls}>{body}</Link> : <div className={cls}>{body}</div>}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                  <p className="px-5 pb-2 pt-4 text-center text-[11.5px] text-ink-500">{t("footer")}</p>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
