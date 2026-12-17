"use client";

import { ThemeToggle } from "@/components/shell/ThemeToggle";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Briefcase, MessageCircle, CalendarDays, ChevronDown, FileText, FolderOpen, HelpCircle, Home, LayoutGrid, LogOut, Menu, Settings, Sparkles, Trophy, UserRound, Wrench, X, type LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/shell/BrandLogo";
import { cn } from "@/lib/utils";
import { ComingSoonDialog } from "@/components/affiliate/ComingSoonDialog";
import { NotificationBell } from "@/components/affiliate/NotificationBell";
import { LanguageToggle } from "@/components/i18n/LanguageSwitcher";
import { useTranslations } from "next-intl";

/** `label` = kunci terjemahan di nav.menu. */
type Item = { href: string; label: string; icon: LucideIcon; exact?: boolean; soon?: boolean; children?: Item[] };

const ITEMS: Item[] = [
  { href: "/member", label: "dashboard", icon: LayoutGrid, exact: true },
  { href: "/member/events", label: "events", icon: CalendarDays },
  {
    href: "/member/tools", label: "tools", icon: Wrench,
    children: [
      { href: "/member/tools/bank-konten", label: "bankKonten", icon: FolderOpen },
      { href: "/member/tools/amunisi", label: "amunisi", icon: Sparkles },
    ],
  },
  { href: "/member/laporan-iklan", label: "adsReport", icon: BarChart3, soon: true },
  { href: "/member/program", label: "program", icon: Briefcase },
  { href: "/member/profil", label: "profile", icon: UserRound },
  { href: "/member/pengaturan", label: "settings", icon: Settings },
  { href: "/member/bantuan", label: "help", icon: HelpCircle },
];

function useActive() {
  const path = usePathname();
  return (i: Item) => (i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/"));
}

/** Rail ikon bulat gaya admin: melebar (label muncul) saat di-hover; di drawer mobile selalu lebar. */
export function AffiliateRail({ expanded = false, onNavigate }: { expanded?: boolean; onNavigate?: () => void }) {
  const active = useActive();
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const L = (i: Item) => t(`menu.${i.label}`);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [soonOf, setSoonOf] = useState<string | null>(null);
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
            <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full border transition", on ? "border-primary bg-primary text-white shadow-soft" : "border-primary-100 bg-white text-primary hover:border-primary rail-hover")}>
              <i.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
          );
          if (i.soon) {
            return (
              <button key={i.href} type="button" onClick={() => setSoonOf(L(i))} title={t("soonTitle", { label: L(i) })} className="flex w-full items-center gap-3 rounded-full pr-3 text-left rail-hover">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 bg-slate-100 text-slate-400">
                  <i.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                <span className={cn(label, "text-slate-400")}>{L(i)}</span>
              </button>
            );
          }
          if (!i.children) {
            return (
              <Link key={i.href} href={i.href} onClick={onNavigate} title={L(i)} className="flex items-center gap-3 rounded-full pr-3 rail-hover">
                {icon}
                <span className={cn(label, on ? "font-semibold text-primary" : "text-ink-700")}>{L(i)}</span>
              </Link>
            );
          }
          const isOpen = open[i.href] ?? childActive;
          return (
            <div key={i.href} className="space-y-2">
              <button type="button" onClick={() => setOpen((o) => ({ ...o, [i.href]: !isOpen }))} aria-expanded={isOpen} title={L(i)} className="flex w-full items-center gap-3 rounded-full pr-3 text-left rail-hover">
                {icon}
                <span className={cn(label, "flex-1", on ? "font-semibold text-primary" : "text-ink-700")}>{L(i)}</span>
                <ChevronDown className={cn(label, "h-4 w-4 text-ink-500 transition-transform", isOpen && "rotate-180")} />
              </button>
              {isOpen && i.children.map((c) => {
                const con = active(c);
                return (
                  <Link key={c.href} href={c.href} onClick={onNavigate} title={L(c)} className={cn("flex items-center gap-3 rounded-full pr-3 rail-hover", expanded ? "pl-5" : "group-hover/rail:pl-5")}>
                    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full border transition", con ? "border-primary bg-primary text-white shadow-soft" : "border-primary-100 bg-white text-primary hover:border-primary rail-hover")}>
                      <c.icon className="h-4 w-4" strokeWidth={1.8} />
                    </span>
                    <span className={cn(label, con ? "font-semibold text-primary" : "text-ink-700")}>{L(c)}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
      {soonOf && <ComingSoonDialog onClose={() => setSoonOf(null)} text={t.rich("comingSoonText", { feature: soonOf, b: (c) => <b className="text-slate-700">{c}</b> })} />}
      <div className="mt-2 border-t border-slate-200/70 pt-3">
        <form action="/api/auth/affiliate-logout" method="post">
          <button type="submit" title={tc("logout")} className="flex w-full items-center gap-3 rounded-full pr-3 rail-hover">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-rose-500"><LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} /></span>
            <span className={cn(label, "text-rose-500")}>{tc("logout")}</span>
          </button>
        </form>
      </div>
    </nav>
  );
}

/** Tab bar bawah ala aplikasi mobile (hanya < lg). Tombol Menu di tengah membuka popup berisi seluruh menu. */
/** Kunci terjemahan nav.tabs untuk label tab bawah. */
const TAB_LABEL: Record<string, string> = { "/member": "home", "/member/events": "event", "/member/tools": "tools", "/member/program": "program" };
const by = (h: string) => ITEMS.find((i) => i.href === h)!;
// Kiri: Beranda, Program | Tengah: Menu | Kanan: Event, Tools
const TAB_LEFT: Item[] = [by("/member"), by("/member/program")];
const TAB_RIGHT: Item[] = [by("/member/events"), by("/member/tools")];
// Isi popup menu: SAMA dengan "Menu Cepat" di dashboard (termasuk yang berstatus Coming soon)
type MenuEntry = { label: string; icon: LucideIcon; href: string; external?: boolean; soon?: boolean; disabled?: boolean; img?: string };

export function AffiliateBottomNav({ groupUrl = "", smClassSoon = false }: { groupUrl?: string; smClassSoon?: boolean }) {
  const active = useActive();
  const t = useTranslations("nav");
  // label = kunci terjemahan nav.sheet
  const MENU: MenuEntry[] = [
    { label: "groupMember", icon: MessageCircle, href: groupUrl || "#", external: true, disabled: !groupUrl },
    { label: "smClass", icon: FolderOpen, href: "/member/sm-class", soon: smClassSoon },
    { label: "program", icon: Briefcase, href: "/member/program" },
    { label: "event", icon: CalendarDays, href: "/member/events" },
    { label: "tools", icon: Wrench, href: "/member/tools" },
    { label: "adsReport", icon: BarChart3, href: "/member/laporan-iklan", soon: true },
    { label: "eForm", icon: FileText, href: "#", soon: true, img: "/logo-enegic.png" },
    { label: "enagicRank", icon: Trophy, href: "#", soon: true, img: "/logo-enegic.png" },
  ];
  const [soonOf, setSoonOf] = useState<string | null>(null);
  const path = usePathname();
  const [sheet, setSheet] = useState(false);
  const tab = "group relative flex h-[58px] flex-1 flex-col items-center justify-center gap-0.5 transition active:scale-95";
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
      <Link key={i.href} href={i.href} aria-label={t(`tabs.${TAB_LABEL[i.href]}`)} aria-current={on ? "page" : undefined} className={tab}>
        <span className={cn("grid h-8 w-14 place-items-center transition-colors duration-300", on ? "text-primary" : "text-slate-400")}>
          {i.href === "/member" ? <Home className="h-[22px] w-[22px]" strokeWidth={on ? 2.3 : 1.8} /> : <i.icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.3 : 1.8} />}
        </span>
        <span className={cn("text-[10.5px] leading-none tracking-wide transition-colors", on ? "font-bold text-primary" : "font-medium text-slate-400")}>{t(`tabs.${TAB_LABEL[i.href]}`)}</span>
      </Link>
    );
  };

  return (
    <div className="lg:hidden">
      {/* Latar gelap: selalu ter-render supaya bisa memudar halus */}
      <div
        onClick={() => setSheet(false)}
        aria-hidden
        className={cn("fixed inset-0 z-40 bg-gradient-to-t from-primary-700/45 via-slate-900/30 to-slate-900/20 backdrop-blur-[6px] transition-opacity duration-300", sheet ? "opacity-100" : "pointer-events-none opacity-0")}
      />
      {/* Popup menu lengkap */}
      <div
        role="dialog" aria-label={t("sheet.ariaLabel")} aria-hidden={!sheet}
        className={cn(
          "glass-panel fixed inset-x-3 bottom-[calc(112px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md origin-bottom overflow-hidden rounded-[30px] p-4 transition-all duration-[380ms] ease-[cubic-bezier(.22,1,.36,1)]",
          sheet ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-8 scale-[.92] opacity-0",
        )}
      >
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-white/70" />
        <p className="px-1 pb-3 text-[11px] font-bold uppercase tracking-[.18em] text-primary">{t("sheet.title")}</p>
        <div className="grid grid-cols-3 gap-2.5">
          {MENU.map((m, idx) => {
            const on = !m.soon && !m.external && active({ href: m.href, label: m.label, icon: m.icon });
            const glyph = m.img
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={m.img} alt="" className="h-5 w-5 object-contain" />
              : <m.icon className="h-[20px] w-[20px]" strokeWidth={1.9} />;
            const cls = cn(
              "glass-tile relative flex flex-col items-center gap-2 rounded-[20px] px-1.5 py-3 text-center transition-all duration-300 ease-out active:scale-95",
              sheet ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
              on && "glass-tile-on", m.disabled && "opacity-55",
            );
            const style = { transitionDelay: sheet ? `${70 + idx * 35}ms` : "0ms" };
            const inner = (
              <>
                <span className={cn("grid h-10 w-10 place-items-center rounded-full shadow-[0_6px_14px_-6px_rgba(1,50,90,.45)]", on ? "bg-white text-primary" : m.soon ? "bg-white/60 text-slate-400" : "bg-white/80 text-primary")}>{glyph}</span>
                <span className={cn("w-full truncate text-[11.5px] font-semibold leading-tight", on ? "text-white" : m.soon ? "text-slate-500" : "text-ink")}>{t(`sheet.${m.label}`)}</span>
                {m.soon && <span className="absolute -right-1 -top-1 rounded-full bg-amber-400 px-1.5 py-px text-[8px] font-bold uppercase leading-none text-white shadow-sm">{t("sheet.soonBadge")}</span>}
                {m.disabled && <span className="-mt-1 text-[9.5px] text-ink-500">{t("sheet.unavailable")}</span>}
              </>
            );
            if (m.soon) return <button key={m.label} type="button" tabIndex={sheet ? 0 : -1} onClick={() => { setSheet(false); setSoonOf(t(`sheet.${m.label}`)); }} style={style} className={cls}>{inner}</button>;
            if (m.disabled) return <div key={m.label} aria-disabled style={style} className={cls}>{inner}</div>;
            if (m.external) return <a key={m.label} href={m.href} target="_blank" rel="noopener noreferrer" tabIndex={sheet ? 0 : -1} onClick={() => setSheet(false)} style={style} className={cls}>{inner}</a>;
            return <Link key={m.label} href={m.href} tabIndex={sheet ? 0 : -1} onClick={() => setSheet(false)} style={style} className={cls}>{inner}</Link>;
          })}
        </div>
      </div>

      {soonOf && <ComingSoonDialog onClose={() => setSoonOf(null)} text={t.rich("comingSoonText", { feature: soonOf, b: (c) => <b className="text-slate-700">{c}</b> })} />}
      <nav className="nav-rise fixed inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-stretch rounded-[30px] border border-white/80 bg-white/95 px-2 pb-1.5 pt-2 shadow-[0_18px_40px_-14px_rgba(1,50,90,.5),0_2px_6px_rgba(1,50,90,.08)] backdrop-blur-xl">
        {TAB_LEFT.map(renderTab)}
        {/* Tombol Menu di tengah: bulat penuh bergradasi, menyembul di atas bar */}
        <div className="relative flex w-[80px] shrink-0 justify-center">
          <button
            type="button" onClick={() => setSheet((x) => !x)} aria-expanded={sheet} aria-label={sheet ? t("tabs.closeMenu") : t("tabs.openMenu")}
            // Border kilau berjalan di cincin putih tombol (shine-ring): biru di mode terang, putih di mode gelap.
            className={cn(
              "shine-edge shine-ring absolute -top-8 grid h-[60px] w-[60px] place-items-center rounded-full bg-gradient-to-br from-primary via-primary to-brand-400 text-white ring-[6px] ring-white transition-all duration-300 active:scale-90",
              sheet ? "rotate-45 shadow-[0_8px_18px_-8px_rgba(2,91,149,.7)]" : "shadow-[0_16px_28px_-10px_rgba(2,91,149,.9)]",
            )}
          >
            <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/25 to-transparent" />
            <LayoutGrid className={cn("absolute h-6 w-6 transition-all duration-300", sheet ? "scale-50 opacity-0" : "scale-100 opacity-100")} />
            <X className={cn("absolute h-6 w-6 -rotate-45 transition-all duration-300", sheet ? "scale-100 opacity-100" : "scale-50 opacity-0")} />
          </button>
          <span className={cn("absolute bottom-1.5 text-[10.5px] leading-none tracking-wide transition-colors", sheet ? "font-bold text-primary" : "font-medium text-slate-400")}>{t("tabs.menu")}</span>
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
  const t = useTranslations("nav.topbar");
  const initials = name.split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");
  const notifKey = code || name;
  const enagic = enagicId?.trim() ? t("enagicId", { id: enagicId.trim() }) : t("enagicEmpty");
  const pills = [
    { href: "/member", label: t("pillDashboard"), on: path === "/member" },
    { href: "/member/program", label: t("pillProgram"), on: path.startsWith("/member/program") },
    { href: "/member/events", label: t("pillEvent"), on: path.startsWith("/member/events") },
    { href: "/member/laporan-iklan", label: t("pillAdsReport"), on: path.startsWith("/member/laporan-iklan") },
  ];
  return (
    <>
      {/* Mobile dashboard: header biru ala referensi (label kecil + nama, tombol kotak di kanan) */}
      {path === "/member" ? (
      <header className="top-fade fixed inset-x-0 top-0 z-40 logo-grad-bar flex h-[68px] items-center gap-2 rounded-b-[24px] px-4 text-white shadow-[0_10px_24px_-14px_rgba(23,90,170,.55)] lg:hidden">
        {/* Avatar + sapaan + nama di atas hero biru (ala referensi); klik → profil */}
        <Link href="/member/profil" aria-label={t("profileAria")} className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-white/25 bg-white/15 text-sm font-bold text-white active:scale-95">
          {photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : (
            /* Belum ada foto: avatar kosong (siluet), bukan inisial */
            <span className="flex h-full w-full items-end justify-center bg-white/90">
              <UserRound className="-mb-1 h-8 w-8 fill-slate-300 text-slate-300" strokeWidth={1.5} />
            </span>
          )}
        </Link>
        <Link href="/member/profil" className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[11.5px] text-white/70">{t("welcome")}</p>
          <p className="mt-0.5 truncate text-[15px] font-semibold tracking-tight">{name}</p>
          <p className="mt-0.5 truncate font-mono text-[10.5px] text-white/75">{enagic}</p>
        </Link>
        <ThemeToggle className="!h-10 !w-10 !border !border-white/25 !bg-white/10 !text-white hover:!bg-white/20" />
        <LanguageToggle tone="dark" className="shrink-0 [&>button]:px-2 [&>svg]:hidden" />
        <NotificationBell storageKey={notifKey} />
        <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-white active:scale-95" onClick={() => setDrawer(true)} aria-label={t("menu")}>
          <Menu className="h-[18px] w-[18px]" />
        </button>
      </header>
      ) : (
      <header className="top-fade fixed inset-x-0 top-0 z-40 logo-grad-bar flex h-16 items-center gap-2 rounded-b-[24px] px-4 text-white shadow-[0_10px_24px_-14px_rgba(23,90,170,.55)] lg:hidden">
        <Link href="/member/profil" aria-label={t("profileAria")} className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-sm font-bold text-white ring-2 ring-white/40">{photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : initials}</Link>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[11px] text-white/70">{t("welcomeWave")}</p>
          <p className="truncate text-[15px] font-semibold text-white">{name}</p>
          <p className="truncate font-mono text-[10.5px] text-white/75">{enagic}</p>
        </div>
        <ThemeToggle className="!h-10 !w-10 !border !border-white/25 !bg-white/10 !text-white hover:!bg-white/20" />
        <LanguageToggle tone="dark" className="shrink-0 [&>button]:px-2 [&>svg]:hidden" />
        <NotificationBell storageKey={notifKey} />
        <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-white active:scale-95" onClick={() => setDrawer(true)} aria-label={t("menu")}>
          <Menu className="h-[18px] w-[18px]" />
        </button>
      </header>
      )}

      {/* Desktop: topbar logo, pil navigasi, profil */}
      <header className="top-fade fixed inset-x-0 top-0 z-40 hidden h-14 items-center gap-3 border-b border-slate-200/70 bg-white/85 px-2 backdrop-blur lg:flex">
        <Link href="/member" className="shrink-0"><BrandLogo className="h-9" /></Link>
        <nav className="mx-auto flex items-center gap-1.5">
          {pills.map((p) => (
            <Link key={p.href} href={p.href} className={cn("rounded-full border px-4 py-2 text-[13px] font-medium transition", p.on ? "border-transparent logo-grad-bar text-white" : "border-slate-200/80 bg-white/70 text-ink-700 hover:bg-white")}>{p.label}</Link>
          ))}
        </nav>
        <LanguageToggle tone="light" className="shrink-0" />
        <NotificationBell storageKey={notifKey} variant="plain" />
        <ThemeToggle />
        <Link href="/member/profil" title={t("profileAria")} className="flex items-center gap-2.5 rounded-full py-0.5 pl-0.5 pr-2 hover:bg-white/60">
          <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-xs font-bold text-white ring-2 ring-white">{photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : initials}</span>
          <span className="text-left leading-tight">
            <span className="block text-sm font-semibold text-ink">{name}</span>
            <span className="block text-xs text-ink-500">{enagic}</span>
          </span>
        </Link>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm lg:hidden" onClick={() => setDrawer(false)}>
          <div className="app-frame h-full w-72 rounded-r-[28px] p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <BrandLogo className="h-9" />
              <button onClick={() => setDrawer(false)} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-ink-700"><X className="h-4 w-4" /></button>
            </div>
            <div className="h-[calc(100%-3.5rem)]"><AffiliateRail expanded onNavigate={() => setDrawer(false)} /></div>
          </div>
        </div>
      )}
    </>
  );
}
