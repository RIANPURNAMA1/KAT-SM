"use client";

import { ThemeToggle } from "@/components/shell/ThemeToggle";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Briefcase, CalendarDays, ChevronDown, FileText, FolderOpen, GraduationCap, HelpCircle, Home, LayoutGrid, LogOut, Menu, Sparkles, Trophy, UserRound, Wrench, X, type LucideIcon } from "lucide-react";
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

/** Tab bar bawah ala aplikasi mobile (hanya < lg). Tombol Menu di tengah membuka popup berisi seluruh menu. */
const TAB_LABEL: Record<string, string> = { "/affiliate": "Home", "/affiliate/events": "Event", "/affiliate/laporan-iklan": "Laporan", "/affiliate/program": "Program" };
const by = (h: string) => ITEMS.find((i) => i.href === h)!;
// Kiri: Beranda, Program | Tengah: Menu | Kanan: Event, Laporan
const TAB_LEFT: Item[] = [by("/affiliate"), by("/affiliate/program")];
const TAB_RIGHT: Item[] = [by("/affiliate/events"), by("/affiliate/laporan-iklan")];
// Isi popup menu lengkap (Tools dipecah jadi anak-anaknya)
const MENU_ALL: Item[] = ITEMS.flatMap((i) => (i.children ? i.children : [i]));

export function AffiliateBottomNav({ eformUrl = "", rankUrl = "" }: { eformUrl?: string; rankUrl?: string }) {
  const active = useActive();
  // Menu eksternal Enagic: ikut tampil di popup; tanpa URL tampil nonaktif ("Segera")
  const EXTERNAL = [
    { label: "E-Form Enagic", icon: FileText, url: eformUrl },
    { label: "Enagic Rank", icon: Trophy, url: rankUrl },
  ];
  const path = usePathname();
  const [sheet, setSheet] = useState(false);
  const tab = "relative flex h-[56px] flex-1 flex-col items-center justify-center gap-0.5 active:scale-95 transition";
  // Tutup menu saat pindah halaman
  const [last, setLast] = useState(path);
  if (last !== path) { setLast(path); setSheet(false); }
  useEffect(() => {
    if (!sheet) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setSheet(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [sheet]);

  const renderTab = (i: Item) => {
    const on = active(i);
    return (
      <Link key={i.href} href={i.href} aria-label={i.label} aria-current={on ? "page" : undefined} className={tab}>
        <span className={cn("grid h-9 w-9 place-items-center rounded-full transition", on ? "bg-primary text-white shadow-soft" : "text-slate-500")}>
          {i.href === "/affiliate" ? <Home className="h-[20px] w-[20px]" strokeWidth={on ? 2.2 : 1.8} /> : <i.icon className="h-[20px] w-[20px]" strokeWidth={on ? 2.2 : 1.8} />}
        </span>
        <span className={cn("text-[11px] leading-none", on ? "font-semibold text-primary" : "font-medium text-slate-400")}>{TAB_LABEL[i.href] ?? i.label}</span>
      </Link>
    );
  };

  return (
    <div className="lg:hidden">
      {/* Latar gelap: selalu ter-render supaya bisa memudar halus */}
      <div
        onClick={() => setSheet(false)}
        aria-hidden
        className={cn("fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[2px] transition-opacity duration-300", sheet ? "opacity-100" : "pointer-events-none opacity-0")}
      />
      {/* Popup menu lengkap */}
      <div
        role="dialog" aria-label="Menu lengkap" aria-hidden={!sheet}
        className={cn(
          "fixed inset-x-3 bottom-[calc(104px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md origin-bottom rounded-[28px] border border-white/60 bg-white p-4 shadow-[0_24px_60px_-20px_rgba(1,50,90,.5)] transition-all duration-[380ms] ease-[cubic-bezier(.22,1,.36,1)]",
          sheet ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-8 scale-[.92] opacity-0",
        )}
      >
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-slate-200" />
        <p className="px-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-500">Menu</p>
        <div className="grid grid-cols-3 gap-2.5">
          {MENU_ALL.map((m, idx) => {
            const on = active(m);
            return (
              <Link
                key={m.href} href={m.href} tabIndex={sheet ? 0 : -1} onClick={() => setSheet(false)}
                style={{ transitionDelay: sheet ? `${70 + idx * 35}ms` : "0ms" }}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl border px-1.5 py-3 text-center transition-all duration-300 ease-out active:scale-95",
                  sheet ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
                  on ? "border-primary bg-primary text-white shadow-soft" : "border-slate-200/80 bg-slate-50 text-ink-700",
                )}
              >
                <m.icon className="h-[22px] w-[22px]" strokeWidth={1.8} />
                <span className="w-full truncate text-[11.5px] font-semibold leading-tight">{m.label}</span>
              </Link>
            );
          })}
          {EXTERNAL.map((m, k) => {
            const idx = MENU_ALL.length + k;
            const cls = cn(
              "flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-1.5 py-3 text-center text-ink-700 transition-all duration-300 ease-out",
              sheet ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
              m.url ? "active:scale-95" : "opacity-60",
            );
            const inner = (
              <>
                <m.icon className="h-[22px] w-[22px]" strokeWidth={1.8} />
                <span className="w-full truncate text-[11.5px] font-semibold leading-tight">{m.label}</span>
                {!m.url && <span className="-mt-1 text-[9.5px] text-ink-500">Segera</span>}
              </>
            );
            const style = { transitionDelay: sheet ? `${70 + idx * 35}ms` : "0ms" };
            return m.url ? (
              <a key={m.label} href={m.url} target="_blank" rel="noopener noreferrer" tabIndex={sheet ? 0 : -1} onClick={() => setSheet(false)} style={style} className={cls}>{inner}</a>
            ) : (
              <div key={m.label} aria-disabled style={style} className={cls}>{inner}</div>
            );
          })}
        </div>
      </div>

      <nav className="nav-rise fixed inset-x-4 bottom-[calc(12px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-stretch rounded-full border border-slate-200/80 bg-white px-2 py-1 shadow-[0_12px_32px_-12px_rgba(1,50,90,.45)]">
        {TAB_LEFT.map(renderTab)}
        {/* Tombol Menu di tengah, menonjol di atas bar */}
        <div className="relative flex w-[72px] shrink-0 justify-center">
          <button
            type="button" onClick={() => setSheet((x) => !x)} aria-expanded={sheet} aria-label={sheet ? "Tutup menu" : "Buka menu"}
            className="absolute -top-6 grid h-[58px] w-[58px] place-items-center rounded-full bg-primary text-white shadow-[0_14px_28px_-8px_rgba(2,91,149,.85)] ring-[5px] ring-white transition-transform duration-300 active:scale-90"
          >
            <LayoutGrid className={cn("absolute h-6 w-6 transition-all duration-300", sheet ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100")} />
            <X className={cn("absolute h-6 w-6 transition-all duration-300", sheet ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0")} />
          </button>
          <span className={cn("absolute bottom-1.5 text-[11px] leading-none transition-colors", sheet ? "font-semibold text-primary" : "font-medium text-slate-400")}>Menu</span>
        </div>
        {TAB_RIGHT.map(renderTab)}
      </nav>
    </div>
  );
}

/** Topbar tetap gaya admin: logo, pil navigasi cepat, profil. Hamburger membuka drawer di mobile. */
export function AffiliateTopbar({ name, code, enagicId, photoUrl }: { name: string; code: string | null; enagicId?: string | null; photoUrl?: string | null }) {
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
      <header className="top-fade fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2.5 bg-primary px-4 text-white lg:hidden">
        <Link href="/affiliate/profil" className="min-w-0 flex-1 leading-tight">
          <p className="text-[11.5px] text-white/75">No. ID Enagic{enagicId ? "" : " belum diisi"}</p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[15px] font-semibold">
            <UserRound className="h-4 w-4 shrink-0 text-amber-300" strokeWidth={2.4} />
            <span className="truncate">{enagicId || name}</span>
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
      <header className="top-fade fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-3 bg-white/90 px-4 backdrop-blur lg:hidden">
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
      <header className="top-fade fixed inset-x-0 top-0 z-40 hidden h-14 items-center gap-3 border-b border-slate-200/70 bg-white/85 px-2 backdrop-blur lg:flex">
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
