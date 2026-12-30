"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft, BookOpen, Bell, Mail, MessageCircle, CalendarDays, Contact, CreditCard, Globe, History, LayoutGrid, LifeBuoy, LogOut, Megaphone,
  MousePointerClick, Package, PanelsTopLeft, PlayCircle, Percent, Presentation, Settings, ShieldCheck, ShoppingBag, Ticket,
  TrendingUp, Users, Wallet, ChevronDown, PhoneCall, ClipboardCheck, BarChart3, Sparkles, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BDK_NAV, type NavGroup } from "./nav";

const ICONS: Record<string, LucideIcon> = {
  BookOpen, Mail, MessageCircle, Settings, Bell, CalendarDays, Contact, CreditCard, Globe, History, LayoutGrid, Megaphone, MousePointerClick, Package,
  PanelsTopLeft, PlayCircle, Percent, Presentation, ShieldCheck, ShoppingBag, Ticket, TrendingUp, Users, Wallet,
  PhoneCall, ClipboardCheck, BarChart3, Sparkles,
};

/**
 * Navigasi gaya "icon rail": ikon bulat, item aktif biru. Pada desktop rail melebar saat
 * kursor diarahkan (label muncul); di drawer mobile selalu dalam mode lebar (`expanded`).
 */
export function Sidebar({ groups, badges, canSettings, canKeuangan, onNavigate, expanded = false }: {
  groups: NavGroup[]; badges: Record<string, number>; canSettings: boolean; canKeuangan: boolean; onNavigate?: () => void; expanded?: boolean;
}) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"))
    // /admin/events/pengajuan punya menu sendiri, jadi menu "Event" tidak ikut menyala di sana.
    && !(href === "/admin/events" && path.startsWith("/admin/events/pengajuan"));
  const label = cn(
    "whitespace-nowrap text-[13px] font-medium transition-opacity duration-150",
    expanded ? "opacity-100" : "pointer-events-none opacity-0 group-hover/rail:opacity-100",
  );

  // Grup menu bisa dilipat. Pilihan diingat di perangkat; grup yang berisi halaman aktif selalu terbuka.
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  useEffect(() => { try { setClosed(JSON.parse(localStorage.getItem("katsm_nav_closed") ?? "{}")); } catch { /* abaikan */ } }, []);
  const toggle = (k: string) => setClosed((c) => { const n = { ...c, [k]: !c[k] }; try { localStorage.setItem("katsm_nav_closed", JSON.stringify(n)); } catch { /* abaikan */ } return n; });
  const Group = ({ id, title, suffix, hasActive, badge = 0, divider, children }: { id: string; title: string; suffix?: string; hasActive: boolean; badge?: number; divider?: boolean; children: ReactNode }) => {
    const open = !closed[id] || hasActive;
    return (
      <div className="space-y-2">
        {divider && <div className="mx-auto h-px w-6 bg-primary-100" style={expanded ? { marginLeft: 8 } : undefined} />}
        <button type="button" onClick={() => toggle(id)} aria-expanded={open}
          className={cn(label, "group-hover/rail:pointer-events-auto flex w-full items-center justify-between gap-2 rounded-full px-2 py-1 text-left text-[10px] font-semibold uppercase tracking-wider hover:bg-primary-50", open ? "text-ink-500" : "text-primary", !expanded && "h-0 overflow-hidden py-0 group-hover/rail:h-auto group-hover/rail:py-1")}>
          <span className="truncate">{title}{suffix}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            {!open && badge > 0 && <span className="rounded-full bg-primary px-1.5 py-px text-[10px] font-bold normal-case tracking-normal text-white">{badge > 99 ? "99+" : badge}</span>}
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !open && "-rotate-90")} />
          </span>
        </button>
        {/* Mode ikon (rail tertutup) tetap menampilkan semua ikon; lipatan berlaku saat rail melebar. */}
        <div className={cn("space-y-2", !open && (expanded ? "hidden" : "group-hover/rail:hidden"))}>{children}</div>
      </div>
    );
  };

  const Item = ({ href, icon: Icon, text, badge = 0, danger }: { href: string; icon: LucideIcon; text: string; badge?: number; danger?: boolean }) => {
    const active = isActive(href);
    return (
      <Link href={href} onClick={onNavigate} title={text} className="flex items-center gap-3 rounded-full pr-3 hover:bg-primary-50">
        <span
          className={cn(
            "relative grid h-10 w-10 shrink-0 place-items-center rounded-full border transition",
            active ? "border-primary bg-primary text-white shadow-soft" : "border-primary-100 bg-white text-primary hover:border-primary hover:bg-primary-50",
            danger && "text-rose-500",
          )}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
          {badge > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-500" />}
        </span>
        <span className={cn(label, active ? "font-semibold text-primary" : danger ? "text-rose-500" : "text-ink-700")}>
          {text}
          {badge > 0 && <span className="ml-2 rounded-full bg-primary px-1.5 py-px text-[10px] font-bold text-white">{badge > 99 ? "99+" : badge}</span>}
        </span>
      </Link>
    );
  };

  // Area Bisnis di Korea: sidebar diganti menu BDK + tombol kembali ke menu utama.
  if (path === "/admin/bdk" || path.startsWith("/admin/bdk/")) {
    const on = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));
    return (
      <nav className="flex h-full flex-col">
        <div className="scrollbar-none flex-1 space-y-2 overflow-y-auto overflow-x-hidden py-1">
          <Item href="/admin" icon={ArrowLeft} text="Kembali ke KAT SM" />
          <div className="mx-auto h-px w-6 bg-primary-100" style={expanded ? { marginLeft: 8 } : undefined} />
          {BDK_NAV.map((g) => ({ ...g, items: g.items.filter((it) => !it.keuangan || canKeuangan) })).map((g) => (
            <Group key={g.title} id={`bdk:${g.title}`} title={g.title} suffix=" · Bisnis di Korea" hasActive={g.items.some((it) => on(it.href, it.exact))}>
              {g.items.map((it) => {
                const Icon = ICONS[it.icon] ?? LayoutGrid;
                const active = on(it.href, it.exact);
                return (
                  <Link key={it.href} href={it.href} onClick={onNavigate} title={it.label} className="flex items-center gap-3 rounded-full pr-3 hover:bg-primary-50">
                    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full border transition", active ? "border-primary bg-primary text-white shadow-soft" : "border-primary-100 bg-white text-primary hover:border-primary hover:bg-primary-50")}>
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                    </span>
                    <span className={cn(label, active ? "font-semibold text-primary" : "text-ink-700")}>{it.label}</span>
                  </Link>
                );
              })}
            </Group>
          ))}
        </div>
      </nav>
    );
  }

  return (
    <nav className="flex h-full flex-col">
      <div className="scrollbar-none flex-1 space-y-2 overflow-y-auto overflow-x-hidden py-1">
        {groups.map((g, gi) => (
          <Group key={g.title} id={g.title} title={g.title} divider={gi > 0} hasActive={g.items.some((it) => isActive(it.href))}
            badge={g.items.reduce((n, it) => n + (it.badgeKey ? badges[it.badgeKey] ?? 0 : 0), 0)}>
            {g.items.map((it) => (
              <Item key={it.href} href={it.href} icon={ICONS[it.icon] ?? LayoutGrid} text={it.label} badge={it.badgeKey ? badges[it.badgeKey] : 0} />
            ))}
          </Group>
        ))}
      </div>
      <div className="mt-2 space-y-2 border-t border-slate-200/70 pt-3">
        <Item href="/admin/help" icon={LifeBuoy} text="Bantuan" />
        {canSettings && <Item href="/admin/settings" icon={Settings} text="Pengaturan" />}
        <form action="/api/auth/logout" method="post">
          <button title="Log out" className="flex w-full items-center gap-3 rounded-full pr-3 hover:bg-primary-50">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-rose-500">
              <LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
            <span className={cn(label, "text-rose-500")}>Log out</span>
          </button>
        </form>
      </div>
    </nav>
  );
}
