import Link from "next/link";
import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { btnClass } from "./ui";
import { cn } from "@/lib/utils";

export type SP = Record<string, string | string[] | undefined>;
export const sp1 = (sp: SP, k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? "";

export const PAGE_SIZE = 20;
export function pageOf(sp: SP) {
  const p = Math.max(1, parseInt(sp1(sp, "page") || "1", 10) || 1);
  return { page: p, skip: (p - 1) * PAGE_SIZE, take: PAGE_SIZE };
}

function qs(sp: SP, patch: Record<string, string | number | null>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val) u.set(k, val);
  }
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === "") u.delete(k);
    else u.set(k, String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : "";
}

export function Pagination({ sp, total, basePath }: { sp: SP; total: number; basePath: string }) {
  const { page } = pageOf(sp);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3 text-xs text-slate-500">
      <span>
        Menampilkan {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} dari {total.toLocaleString("id-ID")}
      </span>
      <div className="flex gap-1.5">
        <Link aria-disabled={page <= 1} href={`${basePath}${qs(sp, { page: page - 1 })}`} className={cn(btnClass("secondary", "sm"), page <= 1 && "pointer-events-none opacity-40")}>Sebelumnya</Link>
        <span className="grid place-items-center px-2 font-medium text-slate-700">{page}/{pages}</span>
        <Link aria-disabled={page >= pages} href={`${basePath}${qs(sp, { page: page + 1 })}`} className={cn(btnClass("secondary", "sm"), page >= pages && "pointer-events-none opacity-40")}>Berikutnya</Link>
      </div>
    </div>
  );
}

/** Toolbar filter berbasis GET form (tanpa JS). `children` = <Select name=...> tambahan. */
export function FilterBar({ sp, placeholder = "Cari...", children, extra }: { sp: SP; placeholder?: string; children?: ReactNode; extra?: ReactNode }) {
  return (
    <form className="flex flex-wrap items-center gap-2 px-5 py-4" method="get">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          name="q"
          defaultValue={sp1(sp, "q")}
          placeholder={placeholder}
          className="h-10 w-full rounded-full border border-slate-200/80 bg-white/70 pl-10 pr-4 text-sm outline-none focus:border-ink-500 focus:bg-white focus:ring-4 focus:ring-slate-200/70"
        />
      </div>
      {children}
      <button className={btnClass("secondary", "md")}>Terapkan</button>
      {extra}
    </form>
  );
}

export function FilterSelect({ name, sp, options, all = "Semua" }: { name: string; sp: SP; options: [string, string][]; all?: string }) {
  return (
    <select name={name} defaultValue={sp1(sp, name)} className="h-10 rounded-full border border-slate-200/80 bg-white px-4 pr-8 text-sm text-ink-700 outline-none focus:border-ink-500">
      <option value="">{all}</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

/** Tab navigasi berbasis query/route. */
export function Tabs({ items, active }: { items: { href: string; label: string; key: string; count?: number }[]; active: string }) {
  return (
    <div className="scrollbar-none flex gap-1.5 overflow-x-auto px-5 pt-4">
      {items.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={cn(
            "whitespace-nowrap rounded-full border px-4 py-2 text-[13px] font-medium transition",
            active === t.key ? "border-primary bg-primary text-white" : "border-slate-200/80 bg-white text-ink-700 hover:border-slate-300",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className={cn("ml-1.5 rounded-full px-1.5 py-0.5 text-[10px]", active === t.key ? "bg-white/20 text-white" : "bg-slate-100 text-ink-700")}>{t.count}</span>}
        </Link>
      ))}
    </div>
  );
}
