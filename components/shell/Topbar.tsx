"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Bell, ChevronDown, CircleHelp, Mail, Menu, Search, Settings, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { Sidebar } from "./Sidebar";
import { ThemeToggle } from "./ThemeToggle";
import type { NavGroup } from "./nav";
import { cn } from "@/lib/utils";

/** Halaman yang mendukung filter ?period= di tempat; selain itu pil periode membuka dashboard. */
const PERIOD_PAGES = ["/admin", "/admin/reports", "/admin/tracking", "/admin/products"];

const PILLS = [
  { key: "today", label: "Hari ini" },
  { key: "7d", label: "Minggu ini" },
  { key: "month", label: "Bulan ini" },
];

function RoundIcon({ href, title, children, dot }: { href: string; title: string; children: React.ReactNode; dot?: number }) {
  return (
    <Link href={href} title={title} className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200/80 sm:h-10 sm:w-10 bg-white text-ink-700 transition hover:border-slate-300 hover:text-ink">
      {children}
      {!!dot && dot > 0 && (
        <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-rose-500 px-1 text-[9px] font-bold text-white">
          {dot > 99 ? "99+" : dot}
        </span>
      )}
    </Link>
  );
}

export function Topbar({ admin, unread, pendingPayments, groups, badges, canSettings, canKeuangan }: {
  admin: { name: string; email: string; roleName: string };
  unread: number; pendingPayments: number; groups: NavGroup[]; badges: Record<string, number>; canSettings: boolean; canKeuangan: boolean;
}) {
  const [drawer, setDrawer] = useState(false);
  const path = usePathname();
  const sp = useSearchParams();
  const initials = admin.name.split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");

  const base = PERIOD_PAGES.includes(path) ? path : "/admin";
  const current = PERIOD_PAGES.includes(path) ? sp.get("period") || "month" : null;
  const pillHref = (key: string) => {
    const u = new URLSearchParams(base === path ? sp.toString() : "");
    u.set("period", key);
    u.delete("from"); u.delete("to"); u.delete("page");
    return `${base}?${u.toString()}`;
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-2 border-b border-slate-200/70 bg-white/85 px-2 backdrop-blur sm:gap-3">
        <button className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-ink-700 sm:h-10 sm:w-10 lg:hidden" onClick={() => setDrawer(true)} aria-label="Menu">
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/admin" className="shrink-0"><BrandLogo className="h-8 sm:h-9" /></Link>

        <nav className="mx-auto hidden items-center gap-1.5 md:flex">
          {PILLS.map((p) => (
            <Link
              key={p.key}
              href={pillHref(p.key)}
              className={cn(
                "rounded-full border px-4 py-2 text-[13px] font-medium transition",
                current === p.key ? "border-primary bg-primary text-white" : "border-slate-200/80 bg-white/70 text-ink-700 hover:bg-white",
              )}
            >
              {p.label}
            </Link>
          ))}
          <Link
            href="/admin/reports"
            className={cn(
              "rounded-full border px-4 py-2 text-[13px] font-medium transition",
              path.startsWith("/admin/reports") ? "border-primary bg-primary text-white" : "border-slate-200/80 bg-white/70 text-ink-700 hover:bg-white",
            )}
          >
            Laporan
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2 md:ml-0">
          <span className="hidden sm:block"><ThemeToggle /></span>
          <RoundIcon href="/admin/search" title="Pencarian global"><Search className="h-[17px] w-[17px]" strokeWidth={1.8} /></RoundIcon>
          <RoundIcon href="/admin/payments?status=PENDING_VERIFICATION" title="Pembayaran menunggu verifikasi" dot={pendingPayments}>
            <Mail className="h-[17px] w-[17px]" strokeWidth={1.8} />
          </RoundIcon>
          <RoundIcon href="/admin/notifications" title="Notifikasi" dot={unread}><Bell className="h-[17px] w-[17px]" strokeWidth={1.8} /></RoundIcon>
          <span className="hidden sm:contents">
            <RoundIcon href="/admin/help" title="Bantuan"><CircleHelp className="h-[17px] w-[17px]" strokeWidth={1.8} /></RoundIcon>
            {canSettings && <RoundIcon href="/admin/settings" title="Pengaturan"><Settings className="h-[17px] w-[17px]" strokeWidth={1.8} /></RoundIcon>}
          </span>
          <Link href="/admin/profile" className="flex shrink-0 items-center gap-2.5 rounded-full py-0.5 pl-0.5 hover:bg-white/60 sm:ml-1 lg:pr-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-xs font-bold text-white ring-2 ring-white sm:h-10 sm:w-10">{initials}</span>
            <span className="hidden text-left leading-tight lg:block">
              <span className="block text-sm font-semibold text-ink">{admin.name}</span>
              <span className="block text-xs text-ink-500">{admin.roleName}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-ink-500 lg:block" />
          </Link>
        </div>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm lg:hidden" onClick={() => setDrawer(false)}>
          <div className="app-frame h-full w-72 rounded-r-[28px] p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <BrandLogo className="h-9" />
              <div className="flex items-center gap-2">
                <span className="sm:hidden"><ThemeToggle /></span>
                <button onClick={() => setDrawer(false)} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-ink-700"><X className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="h-[calc(100%-3.5rem)]">
              <Sidebar groups={groups} badges={badges} canSettings={canSettings} canKeuangan={canKeuangan} onNavigate={() => setDrawer(false)} expanded />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
