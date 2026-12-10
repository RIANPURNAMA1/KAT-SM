"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { buyPoolTickets, buyTicketQuota, claimAllSaldoEvent, claimSaldoEvent, type EventActionState } from "@/app/affiliate/event-actions";

const note = (s: EventActionState) =>
  s?.error ? <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{s.error}</p>
  : s?.message ? <p className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{s.message}</p> : null;

/** Form beli kuota tiket untuk satu jenis tiket. */
export function BuyQuotaForm({ ticketTypeId, max }: { ticketTypeId: number; max: number }) {
  const [state, action, pending] = useActionState(buyTicketQuota, null);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <input type="hidden" name="ticketTypeId" value={ticketTypeId} />
        <input type="number" name="quantity" min={1} max={Math.max(1, max)} defaultValue={1} disabled={max < 1} className="h-9 w-16 rounded-full border border-slate-200 bg-white px-3 text-center text-sm outline-none focus:border-brand-500" aria-label="Jumlah tiket" />
        <button type="submit" disabled={pending || max < 1} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-white disabled:opacity-50">
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {max < 1 ? "Stok habis" : "Beli tiket"}
        </button>
      </div>
      {note(state)}
    </form>
  );
}

/** Form beli dari sisa tiket affiliate lain (acak). max = min(sisa pool, waiting list Anda). */
export function BuyPoolForm({ ticketTypeId, max, reason }: { ticketTypeId: number; max: number; reason: string }) {
  const [state, action, pending] = useActionState(buyPoolTickets, null);
  return (
    <form action={action} className="flex flex-col items-stretch gap-1.5">
      <div className="flex items-center gap-2">
        <input type="hidden" name="ticketTypeId" value={ticketTypeId} />
        <input type="number" name="quantity" min={1} max={Math.max(1, max)} defaultValue={max > 0 ? max : 1} disabled={max < 1} className="h-10 w-20 rounded-full border border-slate-200 bg-white px-3 text-center text-sm outline-none focus:border-brand-500 disabled:bg-slate-50" aria-label="Jumlah tiket dari sisa" />
        <button type="submit" disabled={pending || max < 1} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-semibold text-white disabled:opacity-50">
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {max < 1 ? "Belum bisa dibeli" : "Beli dari sisa tiket"}
        </button>
      </div>
      {max < 1 && <p className="text-[11px] text-slate-500">{reason}</p>}
      {note(state)}
    </form>
  );
}

/** Tombol klaim saldo event; aktif setelah event selesai. */
export function ClaimButton({ eventId, enabled, label }: { eventId: number; enabled: boolean; label: string }) {
  const [state, action, pending] = useActionState(claimSaldoEvent, null);
  return (
    <form action={action}>
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={!enabled || pending} className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white disabled:opacity-50">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} {label}
      </button>
      {note(state)}
    </form>
  );
}

/** Tombol klaim semua saldo event di kartu saldo dashboard (gaya putih di atas gradient). */
export function ClaimAllButton({ enabled, hint }: { enabled: boolean; hint: string }) {
  const [state, action, pending] = useActionState(claimAllSaldoEvent, null);
  return (
    <form action={action} className="mt-2.5">
      <button type="submit" disabled={!enabled || pending} className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-brand-600 transition hover:bg-white/90 disabled:bg-white/20 disabled:text-white/70">
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Klaim saldo
      </button>
      {state?.error ? <p className="mt-1.5 text-[10.5px] leading-snug text-white">{state.error}</p>
        : state?.message ? <p className="mt-1.5 text-[10.5px] leading-snug text-white">{state.message}</p>
        : <p className="mt-1.5 text-[10.5px] leading-snug text-white/70">{hint}</p>}
    </form>
  );
}
