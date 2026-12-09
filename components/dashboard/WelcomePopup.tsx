"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Sparkles, X } from "lucide-react";

const COOKIE = "katsm_welcome";

type Item = { title: string; href: string };

const salam = (h: number) => (h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 19 ? "Selamat sore" : "Selamat malam");

/** Popup sambutan sekali per login: dipicu cookie singkat yang dipasang saat login, lalu langsung dihapus. */
export function WelcomePopup({ name, role, items }: { name: string; role: string; items: Item[] }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // untuk animasi masuk
  const [hour, setHour] = useState(9);

  useEffect(() => {
    if (!document.cookie.split("; ").some((c) => c.startsWith(`${COOKIE}=`))) return;
    document.cookie = `${COOKIE}=; path=/; max-age=0`;
    setHour(new Date().getHours());
    setOpen(true);
    const t = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const first = name.split(/\s+/)[0];
  return (
    <div className={`fixed inset-0 z-[100] grid place-items-center p-4 transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`} role="dialog" aria-modal="true" aria-label="Selamat datang">
      <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className={`relative w-full max-w-md overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-20px_rgba(58,90,219,.55)] transition-all duration-500 ${shown ? "translate-y-0 scale-100" : "translate-y-6 scale-95"}`}>
        {/* Hero */}
        <div className="relative overflow-hidden bg-gradient-to-br from-primary-700 via-primary to-brand-400 px-6 pb-12 pt-8 text-white">
          <span className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10" />
          <span className="pointer-events-none absolute -bottom-14 left-6 h-36 w-36 rounded-full bg-white/10" />
          <span className="pointer-events-none absolute right-10 top-14 h-3 w-3 rounded-full bg-white/60" />
          <span className="pointer-events-none absolute left-1/2 top-7 h-2 w-2 rounded-full bg-white/50" />
          <span className="pointer-events-none absolute bottom-10 right-1/3 h-2.5 w-2.5 rounded-full bg-white/40" />
          <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25"><X className="h-4 w-4" /></button>
          <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur"><Sparkles className="h-3.5 w-3.5" /> KAT SM Business Suite</span>
          <p className="relative mt-4 text-[15px] text-white/85">{salam(hour)},</p>
          <h2 className="relative text-[28px] font-bold leading-tight tracking-tight">{first} <span className="inline-block origin-[70%_70%] animate-[wave_1.8s_ease-in-out_1]">👋</span></h2>
        </div>

        {/* Kartu profil melayang */}
        <div className="relative -mt-7 px-6">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 shadow-card">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-sm font-bold text-white">{name.split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("")}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{name}</p>
              <p className="flex items-center gap-1 text-xs text-ink-500"><BadgeCheck className="h-3.5 w-3.5 text-primary" /> {role}</p>
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 pt-5">
          <p className="text-sm text-slate-600">Selamat datang kembali di dashboard admin. Semoga harimu lancar!</p>
          {items.length > 0 ? (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">Perlu perhatian hari ini</p>
              <ul className="mt-2 space-y-1.5">
                {items.map((it) => (
                  <li key={it.href}>
                    <Link href={it.href} onClick={() => setOpen(false)} className="group flex items-center gap-2.5 rounded-xl bg-primary-50 px-3 py-2.5 text-[13px] font-medium text-ink transition hover:bg-primary-100">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                      <span className="min-w-0 flex-1">{it.title}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-primary transition group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2.5 text-[13px] font-medium text-emerald-700">✅ Semua beres, tidak ada tugas yang tertunda.</p>
          )}
          <button type="button" onClick={() => setOpen(false)} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-white shadow-soft transition hover:bg-primary-700">
            Mulai bekerja <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
