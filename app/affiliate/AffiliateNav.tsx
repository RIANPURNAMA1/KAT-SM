"use client";

import { ThemeToggle } from "@/components/shell/ThemeToggle";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Briefcase, CalendarDays, ChevronDown, FolderOpen, GraduationCap, HelpCircle, LayoutGrid, LogOut, Menu, Sparkles, UserRound, Wrench, X, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/shell/Logo";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; exact?: boolean; children?: Item[] };

const ITEMS: Item[] = [
  { href: "/affiliate", label: "Dashboard", icon: LayoutGrid, exact: true },
  { href: "/affiliate/events", label: "Event Mendunia", icon: CalendarDays },
  {
    href: "/affiliate/tools", label: "Tools Marketing", icon: Wrench,
    children: [
      { href: "/affiliate/tools/bank-konten", label: "Bank Konten", icon: FolderOpen },
      { href: "/affiliate/tools/amunisi", label: "Amunisi Promosi", icon: Sparkles },
    ],
  },
  { href: "/affiliate/laporan-iklan", label: "Laporan Iklan", icon: BarChart3 },
  { href: "/affiliate/program", label: "Program", icon: Briefcase },
  { href: "/affiliate/kelas", label: "Kelas Materi", icon: GraduationCap },
  { href: "/affiliate/profil", label: "Profil Saya", icon: UserRound },
  { href: "/affiliate/bantuan", label: "Bantuan", icon: HelpCircle },
];

function useActive() {
  const path = usePathname();
  return (i: Item) => (i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/"));
}

/** Rail ikon bulat gaya admin: melebar (label muncul) saat di-hover; di drawer mobile selalu lebar. */
export function AffiliateRail({ expanded = false, onNavigate }: { expanded?: boolean; onNavigate?: () => void }) {
  const active = useActive();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const label = cn(
    "whitespace-nowrap text-[13px] font-medium transition-opacity duration-150",
    expanded ? "opacity-100" : "pointer-events-none opacity-0 group-hover/rail:opacity-100",
  );
  return (
    <nav className="flex h-full flex-col">
      <div className="scrollbar-none flex-1 space-y-2 overflow-y-auto overflow-x-hidden py-1">
        {ITEMS.map((i) => {
          const childActive = !!i.children?.some(active);
          const on = i.children ? childActive : active(i);
          const icon = (
            <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full border transition", on ? "border-primary bg-primary text-white shadow-soft" : "border-primary-100 bg-white text-primary hover:border-primary hover:bg-primary-50")}>
              <i.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
          );
          if (!i.children) {
            return (
              <Link key={i.href} href={i.href} onClick={onNavigate} title={i.label} className="flex items-center gap-3 rounded-full pr-3 hover:bg-primary-50">
                {icon}
                <span className={cn(label, on ? "font-semibold text-primary" : "text-ink-700")}>{i.label}</span>
              </Link>
            );
          }
          const isOpen = open[i.href] ?? childActive;
          return (
            <div key={i.href} className="space-y-2">
              <button type="button" onClick={() => setOpen((o) => ({ ...o, [i.href]: !isOpen }))} aria-expanded={isOpen} title={i.label} className="flex w-full items-center gap-3 rounded-full pr-3 text-left hover:bg-primary-50">
                {icon}
                <span className={cn(label, "flex-1", on ? "font-semibold text-primary" : "text-ink-700")}>{i.label}</span>
                <ChevronDown className={cn(label, "h-4 w-4 text-ink-500 transition-transform", isOpen && "rotate-180")} />
              </button>
              {isOpen && i.children.map((c) => {
                const con = active(c);
                return (
                  <Link key={c.href} href={c.href} onClick={onNavigate} title={c.label} className={cn("flex items-center gap-3 rounded-full pr-3 hover:bg-primary-50", expanded ? "pl-5" : "group-hover/rail:pl-5")}>
                    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full border transition", con ? "border-primary bg-primary text-white shadow-soft" : "border-primary-100 bg-white text-primary hover:border-primary hover:bg-primary-50")}>
                      <c.icon className="h-4 w-4" strokeWidth={1.8} />
                    </span>
                    <span className={cn(label, con ? "font-semibold text-primary" : "text-ink-700")}>{c.label}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="mt-2 border-t border-slate-200/70 pt-3">
        <form action="/api/auth/affiliate-logout" method="post">
          <button type="submit" title="Keluar" className="flex w-full items-center gap-3 rounded-full pr-3 hover:bg-primary-50">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-rose-500"><LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} /></span>
            <span className={cn(label, "text-rose-500")}>Keluar</span>
          </button>
        </form>
      </div>
    </nav>
  );
}

/** Tab bar bawah ala aplikasi mobile (hanya < lg): ikon + label, indikator aktif. Tools Marketing membuka bottom sheet. */
const TAB_LABEL: Record<string, string> = { "/affiliate": "Beranda", "/affiliate/events": "Event", "/affiliate/tools": "Tools", "/affiliate/laporan-iklan": "Laporan", "/affiliate/program": "Program" };
// Urutan tab bawah: Beranda (Dashboard) selalu di tengah.
const TAB_ORDER: Item[] = (() => {
  const by = (h: string) => ITEMS.find((i) => i.href === h)!;
  return [by("/affiliate/program"), by("/affiliate/events"), by("/affiliate"), by("/affiliate/tools"), by("/affiliate/laporan-iklan")];
})();

export function AffiliateBottomNav() {
  const active = useActive();
  const path = usePathname();
  const [sheet, setSheet] = useState(false);
  const tools = ITEMS.find((i) => i.children)!;
  const toolsOn = !!tools.children?.some(active);
  const tab = "relative flex h-[56px] flex-1 flex-col items-center justify-center gap-1 active:scale-95 transition";
  // Tutup menu saat pindah halaman
  const [last, setLast] = useState(path);
  if (last !== path) { setLast(path); setSheet(false); }

  return (
    <div className="lg:hidden">
      {sheet && <div className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[1px]" onClick={() => setSheet(false)} />}
      {sheet && (
        <div className="fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom))] z-40 rounded-3xl border border-slate-200/80 bg-white p-3 shadow-soft">
          <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-slate-200" />
          <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-500">Tools Marketing</p>
          <div className="grid grid-cols-2 gap-2">
            {tools.children!.map((c) => (
              <Link key={c.href} href={c.href} className={cn("flex items-center gap-2.5 rounded-2xl border p-3 text-[13px] font-semibold active:scale-[.98]", active(c) ? "border-primary bg-primary text-white" : "border-slate-200/80 bg-slate-50 text-ink-700")}>
                <c.icon className="h-5 w-5" strokeWidth={1.8} />{c.label}
              </Link>
            ))}
          </div>
        </div>
      )}
      <nav className="fixed inset-x-4 bottom-[calc(12px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-stretch rounded-full border border-white/50 bg-white/40 px-2 py-1 shadow-[0_12px_32px_-12px_rgba(30,50,120,.45)] backdrop-blur-2xl backdrop-saturate-150">
        {TAB_ORDER.map((i) => {
          const on = i.children ? toolsOn || sheet : active(i);
          const inner = (
            <>
              <span className={cn("grid h-8 w-11 place-items-center rounded-xl transition", on ? "bg-white/80 text-primary shadow-sm" : "text-slate-500")}>
                <i.icon className="h-[21px] w-[21px]" strokeWidth={on ? 2.2 : 1.8} fill={on ? "currentColor" : "none"} fillOpacity={on ? 0.18 : 0} />
              </span>
              <span className={cn("text-[11px] leading-none", on ? "font-semibold text-primary" : "font-medium text-slate-400")}>{TAB_LABEL[i.href] ?? i.label}</span>
            </>
          );
          return i.children ? (
            <button key={i.href} type="button" onClick={() => setSheet((x) => !x)} aria-expanded={sheet} aria-label="Tools Marketing" className={tab}>{inner}</button>
          ) : (
            <Link key={i.href} href={i.href} aria-label={i.label} aria-current={on ? "page" : undefined} className={tab}>{inner}</Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Topbar tetap gaya admin: logo, pil navigasi cepat, profil. Hamburger membuka drawer di mobile. */
export function AffiliateTopbar({ name, code, photoUrl }: { name: string; code: string | null; photoUrl?: string | null }) {
  const [drawer, setDrawer] = useState(false);
  const path = usePathname();
  const initials = name.split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");
  const pills = [
    { href: "/affiliate", label: "Dashboard", on: path === "/affiliate" },
    { href: "/affiliate/program", label: "Program", on: path.startsWith("/affiliate/program") },
    { href: "/affiliate/events", label: "Event", on: path.startsWith("/affiliate/events") },
    { href: "/affiliate/laporan-iklan", label: "Laporan Iklan", on: path.startsWith("/affiliate/laporan-iklan") },
  ];
  return (
    <>
      {/* Mobile dashboard: header biru ala referensi (label kecil + nama, tombol kotak di kanan) */}
      {path === "/affiliate" ? (
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2.5 bg-primary px-4 text-white lg:hidden">
        <Link href="/affiliate/profil" className="min-w-0 flex-1 leading-tight">
          <p className="text-[11.5px] text-white/75">Kode Affiliate{code ? "" : " belum ada"}</p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[15px] font-semibold">
            <UserRound className="h-4 w-4 shrink-0 text-amber-300" strokeWidth={2.4} />
            <span className="truncate">{code ?? name}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-amber-300" />
          </p>
        </Link>
        <ThemeToggle className="!h-10 !w-10 !rounded-xl !bg-white/15 !text-white hover:!bg-white/25" />
        <button className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 text-white active:scale-95" onClick={() => setDrawer(true)} aria-label="Menu">
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/affiliate/profil" aria-label="Profil saya" className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white/20 text-sm font-bold text-white ring-2 ring-white/70 active:scale-95">
          {photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : initials || <UserRound className="h-5 w-5" />}
        </Link>
      </header>
      ) : (
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-3 bg-white/90 px-4 backdrop-blur lg:hidden">
        <Link href="/affiliate/profil" aria-label="Profil saya" className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-sm font-bold text-white ring-2 ring-white">{photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : initials}</Link>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[11px] text-ink-500">Selamat datang 👋</p>
          <p className="truncate text-[15px] font-semibold text-ink">{name}</p>
        </div>
        {code && <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-ink-700 min-[380px]:block">{code}</span>}
        <ThemeToggle />
        <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-ink-700 active:scale-95" onClick={() => setDrawer(true)} aria-label="Menu">
          <Menu className="h-5 w-5" />
        </button>
      </header>
      )}

      {/* Desktop: topbar logo, pil navigasi, profil */}
      <header className="fixed inset-x-0 top-0 z-40 hidden h-14 items-center gap-3 border-b border-slate-200/70 bg-white/85 px-2 backdrop-blur lg:flex">
        <Link href="/affiliate" className="shrink-0"><Logo /></Link>
        <nav className="mx-auto flex items-center gap-1.5">
          {pills.map((p) => (
            <Link key={p.href} href={p.href} className={cn("rounded-full border px-4 py-2 text-[13px] font-medium transition", p.on ? "border-primary bg-primary text-white" : "border-slate-200/80 bg-white/70 text-ink-700 hover:bg-white")}>{p.label}</Link>
          ))}
        </nav>
        <ThemeToggle />
        <Link href="/affiliate/profil" title="Profil saya" className="flex items-center gap-2.5 rounded-full py-0.5 pl-0.5 pr-2 hover:bg-white/60">
          <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-xs font-bold text-white ring-2 ring-white">{photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : initials}</span>
          <span className="text-left leading-tight">
            <span className="block text-sm font-semibold text-ink">{name}</span>
            <span className="block text-xs text-ink-500">Affiliate{code ? ` · ${code}` : ""}</span>
          </span>
        </Link>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm lg:hidden" onClick={() => setDrawer(false)}>
          <div className="app-frame h-full w-72 rounded-r-[28px] p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <Logo />
              <button onClick={() => setDrawer(false)} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-ink-700"><X className="h-4 w-4" /></button>
            </div>
            <div className="h-[calc(100%-3.5rem)]"><AffiliateRail expanded onNavigate={() => setDrawer(false)} /></div>
          </div>
        </div>
      )}
    </>
  );
}
