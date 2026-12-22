import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------- Card
export function Card({ className, ...p }: ComponentProps<"div">) {
  // data-padded: kartu yang sudah punya padding sendiri (p-4 dst.); dipakai Table agar tidak menambah padding ganda.
  const padded = /(^|\s)p[xy]?-\d/.test(className ?? "");
  return <div data-card data-padded={padded ? "" : undefined} className={cn("rounded-md border border-white/80 bg-white/85 shadow-card backdrop-blur-sm", className)} {...p} />;
}

export function CardHeader({ title, subtitle, action, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-5", className)}>
      <div className="min-w-0">
        <h3 className="text-[16px] font-semibold tracking-tight text-ink">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("p-5", className)} {...p} />;
}

// ---------------------------------------------------------------- Page header
export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label?: string } }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/70 px-3 py-1 text-xs font-medium text-ink-700 hover:bg-white">
            ← {back.label ?? "Kembali"}
          </Link>
        )}
        {subtitle && <p className="text-[13px] text-ink-500 md:text-sm">{subtitle}</p>}
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink md:text-[34px]">{title}</h1>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- Button
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "success";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-primary text-white hover:bg-primary-700 shadow-sm",
  secondary: "border border-slate-200/80 bg-white text-ink-700 hover:border-slate-300 hover:bg-white",
  ghost: "text-ink-700 hover:bg-white/70",
  danger: "bg-rose-500 text-white hover:bg-rose-600",
  success: "bg-emerald-500 text-white hover:bg-emerald-600",
};
const SIZE = { sm: "h-8 px-3.5 text-xs", md: "h-10 px-5 text-sm", lg: "h-11 px-6 text-sm" };

export function btnClass(variant: BtnVariant = "primary", size: keyof typeof SIZE = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
    BTN[variant], SIZE[size], className,
  );
}

export function Button({ variant = "primary", size = "md", className, ...p }: ComponentProps<"button"> & { variant?: BtnVariant; size?: keyof typeof SIZE }) {
  return <button className={btnClass(variant, size, className)} {...p} />;
}

export function LinkButton({ href, variant = "primary", size = "md", className, children, ...p }: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: keyof typeof SIZE }) {
  return <Link href={href} className={btnClass(variant, size, className)} {...p}>{children}</Link>;
}

// ---------------------------------------------------------------- Badge
export type Tone = "slate" | "blue" | "green" | "amber" | "red" | "violet" | "cyan";
const TONE: Record<Tone, string> = {
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
  blue: "bg-brand-50 text-brand-600 ring-brand-100",
  green: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  red: "bg-rose-50 text-rose-600 ring-rose-100",
  violet: "bg-violet-50 text-violet-600 ring-violet-100",
  cyan: "bg-cyan-50 text-cyan-700 ring-cyan-100",
};
export function Badge({ tone = "slate", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", TONE[tone], className)}>{children}</span>;
}

/** Warna standar untuk semua status di sistem. */
const STATUS_TONE: Record<string, Tone> = {
  PENDING: "amber", PENDING_PAYMENT: "amber", PENDING_VERIFICATION: "violet", APPROVED: "green", ACTIVE: "green", PAID: "green",
  PUBLISHED: "green", CREDITED: "green", CONVERTED: "green", ATTENDED: "green", CONFIRMED: "blue", JOINED: "green", DONE: "green",
  ON_HOLD: "violet", REJECTED: "red", FAILED: "red", CANCELLED: "red", SUSPENDED: "red", NOT_INTERESTED: "red", NO_SHOW: "red", EXPIRED: "red",
  REFUNDED: "slate", REVERSED: "slate", INACTIVE: "slate", DRAFT: "slate", COMPLETED: "slate", EXHAUSTED: "slate", PAUSED: "amber",
  NEW: "blue", CONTACTED: "cyan", INTERESTED: "violet", FOLLOW_UP: "amber", UNPAID: "slate", BOOKED: "blue", SCHEDULED: "blue",
  RESCHEDULED: "amber", THINKING: "amber",
};
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={STATUS_TONE[status] ?? "slate"}>{label ?? status.replace(/_/g, " ")}</Badge>;
}

// ---------------------------------------------------------------- Form controls
const control = "w-full rounded-md border border-slate-200/80 bg-white px-3.5 text-sm text-ink placeholder:text-slate-400 outline-none transition focus:border-ink-500 focus:ring-4 focus:ring-slate-200/70 disabled:bg-slate-50";

export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={cn(control, "h-10", className)} {...p} />;
}
export function Select({ className, children, ...p }: ComponentProps<"select">) {
  return <select className={cn(control, "h-10 pr-8", className)} {...p}>{children}</select>;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-[90px] py-2", className)} {...p} />;
}
export function Field({ label, hint, children, className, required }: { label: string; hint?: ReactNode; children: ReactNode; className?: string; required?: boolean }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-xs font-semibold text-ink-700">
        {label} {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

// ---------------------------------------------------------------- Table
// Tabel di kartu tanpa padding diberi jarak dari tepi kartu; di kartu ber-padding tidak ditambah lagi.
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto px-5 pb-4 [[data-padded]_&]:px-0 [[data-padded]_&]:pb-0", className)}>
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-[13px] [&_tbody_tr:hover_td]:bg-slate-50">{children}</table>
    </div>
  );
}
export function THead({ children }: { children: ReactNode }) {
  return <thead className="text-xs font-medium text-slate-500">{children}</thead>;
}
export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th className={cn("whitespace-nowrap border-y border-r border-slate-200 bg-slate-100 px-3 py-3 font-medium first:rounded-l-lg first:border-l last:rounded-r-lg", className)}>{children}</th>;
}
export function Td({ children, className, colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) {
  return <td colSpan={colSpan} className={cn("border-b border-r border-slate-200 bg-white px-3 py-3.5 align-middle text-slate-600 transition-colors first:border-l", className)}>{children}</td>;
}
export function EmptyRow({ colSpan, text = "Belum ada data." }: { colSpan: number; text?: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-sm text-slate-400">{text}</td>
    </tr>
  );
}

// ---------------------------------------------------------------- Stat
export function StatCard({ label, value, hint, icon, tone = "blue", href }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: "blue" | "cyan" | "green" | "amber" | "violet" | "red"; href?: string }) {
  const ring = { blue: "bg-brand-50 text-brand-500", cyan: "bg-cyan-50 text-cyan-500", green: "bg-emerald-50 text-emerald-500", amber: "bg-amber-50 text-amber-500", violet: "bg-violet-50 text-violet-500", red: "bg-rose-50 text-rose-500" }[tone];
  const inner = (
    <Card className={cn("flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4", href && "transition hover:-translate-y-0.5 hover:shadow-soft")}>
      {icon && <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full sm:h-11 sm:w-11", ring)}>{icon}</div>}
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium text-ink-500 sm:text-xs">{label}</p>
        <p className="truncate text-base font-bold tracking-tight text-ink sm:text-lg">{value}</p>
        {hint && <p className="truncate text-[11px] text-slate-400">{hint}</p>}
      </div>
    </Card>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export function DescList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{k}</dt>
          <dd className="mt-0.5 break-words text-sm text-slate-800">{v ?? "-"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Alert({ tone = "blue", children }: { tone?: "blue" | "amber" | "red" | "green"; children: ReactNode }) {
  const c = { blue: "border-brand-100 bg-brand-50 text-brand-700", amber: "border-amber-200 bg-amber-50 text-amber-800", red: "border-rose-200 bg-rose-50 text-rose-700", green: "border-emerald-200 bg-emerald-50 text-emerald-700" }[tone];
  return <div className={cn("rounded-md border px-4 py-3 text-sm", c)}>{children}</div>;
}

/** Foto profil bila ada (src); bila belum ada, inisial nama dengan warna tetap per nama. */
export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt={name} className={cn("h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200", className)} />;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");
  const hues = ["bg-brand-100 text-brand-700", "bg-cyan-100 text-cyan-700", "bg-violet-100 text-violet-700", "bg-emerald-100 text-emerald-700", "bg-amber-100 text-amber-700"];
  const h = hues[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % hues.length];
  return <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold", h, className)}>{initials || "?"}</span>;
}

/** Tombol ikon bulat (aksi di header kartu: +, ↗, filter). */
export function IconButton({ href, title, children, className }: { href?: string; title: string; children: ReactNode; className?: string }) {
  const cls = cn("grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-ink-700 transition hover:border-slate-300 hover:text-ink", className);
  return href ? <Link href={href} title={title} className={cls}>{children}</Link> : <span title={title} className={cls}>{children}</span>;
}

/** Pil kecil "Cek >" dsb. */
export function PillLink({ href, children, dark }: { href: string; children: ReactNode; dark?: boolean }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold transition", dark ? "border-primary bg-primary text-white" : "border-slate-200 bg-white text-ink-700 hover:border-slate-300")}>
      {children}
    </Link>
  );
}
