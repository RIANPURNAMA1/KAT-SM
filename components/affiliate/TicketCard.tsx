"use client";

import { useActionState, useState } from "react";
import { Loader2, Minus, Plus, Ticket } from "lucide-react";
import { useTranslations } from "next-intl";
import { buyPoolTickets, buyTicketQuota } from "@/app/member/event-actions";
import { isUnlimitedStock, stokLabel } from "@/lib/ticket-stock";

const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);

/** Kartu satu jenis tiket: harga, untung per tiket, pilih jumlah dengan +/−, total langsung terhitung. */
export function TicketCard({ id, name, normalPrice, affiliatePrice, stock, activeQuota, canBuy, pool }: {
  id: number; name: string; normalPrice: number; affiliatePrice: number; stock: number; activeQuota: number; canBuy: boolean;
  /** Mode "sisa tiket affiliate lain": stock = sisa pool, backlog = waiting list Anda, max = batas beli, reason = alasan belum bisa. */
  pool?: { backlog: number; max: number; reason: string };
}) {
  const t = useTranslations("events");
  // Label stok mengikuti bahasa member (stokLabel di lib/ticket-stock.ts selalu Bahasa Indonesia).
  const stokText = (n: number) => (isUnlimitedStock(n) ? t("ticket.unlimited") : stokLabel(n));
  const [qty, setQty] = useState(pool && pool.max > 0 ? pool.max : 1);
  const [state, action, pending] = useActionState(pool ? buyPoolTickets : buyTicketQuota, null);
  const profit = pool ? 0 : Math.max(0, normalPrice - affiliatePrice);
  const max = pool ? pool.max : Math.min(500, stock);
  const set = (n: number) => setQty(Math.max(1, Math.min(max || 1, Math.floor(n) || 1)));
  const quick = [5, 10, 25].filter((n) => n <= max);

  const notch = (y: "0" | "100%") => ({
    WebkitMask: `radial-gradient(circle 8px at 0 ${y}, #0000 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 8px at 100% ${y}, #0000 98%, #000) right / 51% 100% no-repeat`,
    mask: `radial-gradient(circle 11px at 0 ${y}, #0000 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 11px at 100% ${y}, #0000 98%, #000) right / 51% 100% no-repeat`,
  });

  return (
    <div className="flex flex-col drop-shadow-[0_6px_12px_rgba(2,91,149,.16)]">
      {/* Bagian atas tiket */}
      <div style={notch("100%")} className="relative overflow-hidden rounded-t-2xl bg-gradient-to-br from-primary-700 via-primary to-brand-400 px-3.5 pb-4 pt-3.5 text-white">
        <span className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/10" />
        <span className="pointer-events-none absolute -bottom-8 left-1/3 h-16 w-16 rounded-full bg-white/10" />
        <div className="relative flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/20 backdrop-blur"><Ticket className="h-4 w-4" strokeWidth={1.8} /></span>
            <div className="min-w-0">
              <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-white/70">{t("ticket.label")}</p>
              <p className="truncate text-sm font-bold leading-tight">{name}</p>
            </div>
          </div>
          {profit > 0 && <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-600">{t("ticket.profit", { amount: rp(profit) })}</span>}
        </div>
        <div className="relative mt-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] text-white/70">{t("ticket.yourPrice")}</p>
            <p className="text-xl font-extrabold tracking-tight">{rp(affiliatePrice)}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-white/70">{t("ticket.soldTo")}</p>
            <p className="text-xs font-semibold">{rp(normalPrice)}</p>
          </div>
        </div>
        {pool ? (
          // Mode sisa tiket: dua angka besar agar mudah dibaca
          <div className="relative mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white/15 px-3 py-2.5">
              <p className="text-[12px] font-medium leading-tight text-white/85">{t("ticket.poolOthers")}</p>
              <p className="mt-1 text-[22px] font-extrabold leading-none">{stokText(stock)}{!isUnlimitedStock(stock) && <span className="ml-1 text-[12px] font-semibold text-white/80">{t("unitTickets")}</span>}</p>
            </div>
            <div className="rounded-xl bg-white/15 px-3 py-2.5">
              <p className="text-[12px] font-medium leading-tight text-white/85">{t("ticket.yourWaiting")}</p>
              <p className="mt-1 text-[22px] font-extrabold leading-none">{pool.backlog}<span className="ml-1 text-[12px] font-semibold text-white/80">{t("unitPeople")}</span></p>
            </div>
          </div>
        ) : (
          <p className="relative mt-2.5 inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold text-white">{`${t("ticket.stock", { stock: stokText(stock) })}${activeQuota > 0 ? t("ticket.activeQuota", { count: activeQuota }) : ""}`}</p>
        )}
      </div>

      {/* Bagian bawah (stub) dengan garis sobekan */}
      <div style={notch("0")} className="relative flex-1 rounded-b-2xl bg-white px-3.5 pb-3.5 pt-4">
        <span className="pointer-events-none absolute inset-x-5 top-0 border-t-2 border-dashed border-primary-100" />
        {canBuy ? (
          <form action={action} className="space-y-2">
            <input type="hidden" name="ticketTypeId" value={id} />
            <input type="hidden" name="quantity" value={qty} />
            {pool && max < 1 && <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-center text-[13px] font-medium leading-snug text-amber-800">{pool.reason}</p>}
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-semibold text-ink-700">{t("ticket.qty")}</span>
              <div className="inline-flex items-center rounded-full border border-primary-100 bg-primary-50">
                <button type="button" onClick={() => set(qty - 1)} disabled={qty <= 1 || max < 1} aria-label={t("ticket.minus")} className="grid h-8 w-8 place-items-center rounded-full text-primary hover:bg-primary-100 disabled:opacity-40"><Minus className="h-3.5 w-3.5" /></button>
                <input value={qty} onChange={(e) => set(Number(e.target.value))} inputMode="numeric" aria-label={t("ticket.qty")} className="h-8 w-10 border-0 bg-transparent p-0 text-center text-sm font-bold text-ink outline-none" />
                <button type="button" onClick={() => set(qty + 1)} disabled={qty >= max || max < 1} aria-label={t("ticket.plus")} className="grid h-8 w-8 place-items-center rounded-full text-primary hover:bg-primary-100 disabled:opacity-40"><Plus className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            {quick.length > 0 && (
              <div className="flex flex-wrap justify-end gap-1">
                {quick.map((n) => <button key={n} type="button" onClick={() => set(n)} className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${qty === n ? "border-primary bg-primary text-white" : "border-primary-100 bg-white text-primary hover:bg-primary-50"}`}>{t("ticketsCount", { count: n })}</button>)}
              </div>
            )}
            <div className="rounded-xl bg-primary-50 px-3 py-2 text-xs">
              <div className="flex items-center justify-between"><span className="text-ink-500">{t("ticket.total")}</span><b className="text-sm text-primary">{rp(affiliatePrice * qty)}</b></div>
              {profit > 0 && <div className="mt-0.5 flex items-center justify-between text-[11px]"><span className="text-ink-500">{t("ticket.potential")}</span><b className="text-emerald-600">{rp(profit * qty)}</b></div>}
            </div>
            <button type="submit" disabled={pending || max < 1} className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-full bg-primary text-xs font-semibold text-white shadow-soft transition hover:bg-primary-700 disabled:opacity-50">
              {pending && <Loader2 className="h-4 w-4 animate-spin" />} {max < 1 ? (pool ? t("forms.notYet") : t("forms.soldOut")) : t("ticket.buyN", { count: qty, amount: rp(affiliatePrice * qty) })}
            </button>
            {state?.error && <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{state.error}</p>}
          </form>
        ) : (
          <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-center text-xs text-ink-500">{t("ticket.closed")}</p>
        )}
      </div>
    </div>
  );
}
