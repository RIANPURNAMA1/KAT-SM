"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { BalanceData } from "@/components/affiliate/BalanceCards";

const KEY = "katsm_hide_balance"; // sama dengan kartu saldo lain
const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);

/** Tombol yang memicu window event (mis. "open-analytics"), bisa dipakai dari server component. */
export function EventButton({ event, label, className, children }: { event: string; label: string; className?: string; children: ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={() => window.dispatchEvent(new Event(event))} className={className}>{children}</button>;
}

type Action ={ label: string; href?: string; event?: string };

/** Kerangka kartu ala "Special Offers": label kecil, judul, angka besar, tombol pil; visual di kanan. */
export function OfferCard({ tag, title, value, sub, action, visual }: { tag: string; title: string; value: ReactNode; sub?: ReactNode; action: Action; visual: ReactNode }) {
  const btn = "mt-3 inline-flex h-8 items-center rounded-full bg-primary px-4 text-[12px] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(2,91,149,.8)] active:scale-95";
  return (
    <div className="card-edge shine-edge relative flex min-h-[172px] overflow-hidden !rounded-xl bg-primary-50">
      <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center py-4 pl-4 pr-2">
        <span className="w-fit max-w-full rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold leading-snug text-ink-700 shadow-sm">{tag}</span>
        <p className="mt-2 truncate pb-0.5 text-[16px] font-bold leading-[1.35] text-ink">{title}</p>
        <div className="mt-0.5 min-w-0">{value}</div>
        {sub}
        {action.href
          ? <Link href={action.href} className={btn + " w-fit"}>{action.label}</Link>
          : <button type="button" onClick={() => action.event && window.dispatchEvent(new Event(action.event))} className={btn + " w-fit"}>{action.label}</button>}
      </div>
      <div className="relative w-[42%] shrink-0">
        {/* lengkung pemisah seperti referensi */}
        <span className="pointer-events-none absolute -left-10 top-1/2 h-[230px] w-[230px] -translate-y-1/2 rounded-full border-2 border-primary/25" />
        <div className="absolute inset-y-0 left-0 right-0 overflow-hidden rounded-l-[90px]">{visual}</div>
      </div>
    </div>
  );
}

/** Gambar penuh di sisi kanan kartu (thumbnail program / banner event). Mengisi area dengan object-cover. */
export function SlideImage({ url, alt }: { url: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} loading="eager" decoding="async" className="absolute inset-0 h-full w-full object-cover" />;
}

/** Slide saldo dengan tombol sembunyikan nominal (pakai preferensi yang sama dengan kartu saldo). */
export function BalanceOffer({ data }: { data: BalanceData }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* abaikan */ } }, []);
  const toggle = () => setHidden((h) => { const n = !h; try { localStorage.setItem(KEY, n ? "1" : "0"); } catch { /* abaikan */ } return n; });
  const show = (n: number) => (hidden ? "Rp ••••••" : rp(n));
  const total = data.program.balance + data.event.balance;
  return (
    <OfferCard
      tag="Saldo Anda"
      title="Total Saldo"
      value={
        <div className="flex items-center gap-2">
          <p className="truncate text-[24px] font-extrabold leading-tight tracking-tight text-ink">{show(total)}</p>
          <button type="button" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-ink-500 active:scale-95">
            {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>
      }
      sub={<p className="truncate text-[10.5px] text-ink-500">Iklan {show(data.program.balance)} · Event {show(data.event.balance)}</p>}
      action={{ label: "Lihat Event", href: "/affiliate/events" }}
      visual={
        <div className="grid h-full w-full place-items-center bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-white">
          <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
          <span className="absolute -bottom-8 left-6 h-20 w-20 rounded-full bg-white/10" />
          <span className="relative ml-6 text-center leading-tight">
            <b className="block text-[30px] font-extrabold">{hidden ? "•" : data.event.tickets}</b>
            <span className="text-[10.5px] font-medium text-white/80">tiket terjual</span>
          </span>
        </div>
      }
    />
  );
}
