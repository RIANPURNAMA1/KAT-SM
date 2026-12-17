"use client";

import { useActionState, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { PAYOUT_BANK, PAYOUT_EWALLET, type Payout } from "@/lib/payout";
import { buyPoolTickets, buyTicketQuota, claimAllSaldoEvent, claimSaldoEvent, type EventActionState } from "@/app/member/event-actions";

const note = (s: EventActionState) =>
  s?.error ? <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{s.error}</p>
  : s?.message ? <p className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{s.message}</p> : null;

/** Form beli kuota tiket untuk satu jenis tiket. */
export function BuyQuotaForm({ ticketTypeId, max }: { ticketTypeId: number; max: number }) {
  const t = useTranslations("events.forms");
  const [state, action, pending] = useActionState(buyTicketQuota, null);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <input type="hidden" name="ticketTypeId" value={ticketTypeId} />
        <input type="number" name="quantity" min={1} max={Math.max(1, max)} defaultValue={1} disabled={max < 1} className="h-9 w-16 rounded-full border border-slate-200 bg-white px-3 text-center text-sm outline-none focus:border-brand-500" aria-label={t("qtyAria")} />
        <button type="submit" disabled={pending || max < 1} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-white disabled:opacity-50">
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {max < 1 ? t("soldOut") : t("buy")}
        </button>
      </div>
      {note(state)}
    </form>
  );
}

/** Form beli dari sisa tiket affiliate lain (acak). max = min(sisa pool, waiting list Anda). */
export function BuyPoolForm({ ticketTypeId, max, reason }: { ticketTypeId: number; max: number; reason: string }) {
  const t = useTranslations("events.forms");
  const [state, action, pending] = useActionState(buyPoolTickets, null);
  return (
    <form action={action} className="flex flex-col items-stretch gap-1.5">
      <div className="flex items-center gap-2">
        <input type="hidden" name="ticketTypeId" value={ticketTypeId} />
        <input type="number" name="quantity" min={1} max={Math.max(1, max)} defaultValue={max > 0 ? max : 1} disabled={max < 1} className="h-10 w-20 rounded-full border border-slate-200 bg-white px-3 text-center text-sm outline-none focus:border-brand-500 disabled:bg-slate-50" aria-label={t("poolQtyAria")} />
        <button type="submit" disabled={pending || max < 1} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-semibold text-white disabled:opacity-50">
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {max < 1 ? t("notYet") : t("buyFromPool")}
        </button>
      </div>
      {max < 1 && <p className="text-[11px] text-slate-500">{reason}</p>}
      {note(state)}
    </form>
  );
}

/** Tombol klaim saldo event; aktif setelah event selesai. */
/** Rekening tersimpan member (dipakai untuk mengisi form klaim otomatis). */
export type SavedPayout = Partial<Payout> | null;

const inputCls = "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-brand-500";

/** Isian tujuan transfer: satu dropdown berisi daftar bank & e-wallet, nomor, nama pemilik. */
function PayoutFields({ saved }: { saved: SavedPayout }) {
  const t = useTranslations("events.forms");
  const dikenal = (v?: string) => !!v && (PAYOUT_BANK.includes(v) || PAYOUT_EWALLET.includes(v));
  const awal = saved?.provider ? (dikenal(saved.provider) ? saved.provider : "__lain") : "";
  const [pilih, setPilih] = useState(awal);
  const [lain, setLain] = useState(awal === "__lain" ? saved?.provider ?? "" : "");
  const [lainType, setLainType] = useState<"BANK" | "EWALLET">(saved?.type === "EWALLET" ? "EWALLET" : "BANK");
  const type: "BANK" | "EWALLET" = PAYOUT_EWALLET.includes(pilih) ? "EWALLET" : pilih === "__lain" ? lainType : "BANK";
  const provider = pilih === "__lain" ? lain : pilih;
  const bank = type === "BANK";
  return (
    <div className="space-y-3 text-left">
      <input type="hidden" name="payoutType" value={type} />
      <input type="hidden" name="payoutProvider" value={provider} />
      <label className="block text-xs font-semibold text-slate-600">
        {t("payoutDest")}
        <select required value={pilih} onChange={(e) => setPilih(e.target.value)} className={`mt-1 ${inputCls}`}>
          <option value="" disabled>{t("payoutChoose")}</option>
          <optgroup label="E-wallet">{PAYOUT_EWALLET.map((o) => <option key={o} value={o}>{o}</option>)}</optgroup>
          <optgroup label="Bank">{PAYOUT_BANK.map((o) => <option key={o} value={o}>{o}</option>)}</optgroup>
          <option value="__lain">{t("payoutOther")}</option>
        </select>
      </label>
      {pilih === "__lain" && (
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input required value={lain} onChange={(e) => setLain(e.target.value)} maxLength={60} placeholder={t("payoutOtherPlaceholder")} className={inputCls} />
          <select value={lainType} onChange={(e) => setLainType(e.target.value as "BANK" | "EWALLET")} aria-label={t("payoutTypeAria")} className={`${inputCls} w-auto`}>
            <option value="BANK">Bank</option>
            <option value="EWALLET">E-wallet</option>
          </select>
        </div>
      )}
      <label className="block text-xs font-semibold text-slate-600">
        {bank ? t("bankNo") : t("ewalletNo")}
        <input name="payoutAccount" required inputMode="numeric" maxLength={34}
          defaultValue={saved?.account ?? ""} placeholder={bank ? "1234567890" : "08xxxxxxxxxx"} className={`mt-1 ${inputCls}`} />
      </label>
      <label className="block text-xs font-semibold text-slate-600">
        {bank ? t("ownerBank") : t("ownerEwallet")}
        <input name="payoutName" required maxLength={120} defaultValue={saved?.name ?? ""} placeholder={t("ownerPlaceholder")} className={`mt-1 ${inputCls}`} />
      </label>
      <p className="text-[11px] leading-snug text-slate-500">{t("payoutNote")}</p>
    </div>
  );
}

/** Popup konfirmasi klaim berisi isian tujuan transfer. */
function ClaimDialog({ open, onClose, title, amount, saved, children, pending, state, action }: {
  open: boolean; onClose: () => void; title: string; amount?: string; saved: SavedPayout; children: React.ReactNode; pending: boolean; state: EventActionState;
  action: (fd: FormData) => void;
}) {
  const t = useTranslations("events.forms");
  const tc = useTranslations("common");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Tutup sekali setelah klaim berhasil (hanya saat state berubah, bukan tiap render).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (state?.ok) onClose(); }, [state]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/50 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={title}
      onClick={(e) => e.target === e.currentTarget && !pending && onClose()}>
      {/* Form ada di dalam popup (portal ke body), jadi semua isian ikut terkirim. */}
      <form action={action} className="relative w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
        <button type="button" onClick={onClose} disabled={pending} aria-label={tc("close")} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {amount && <p className="mt-0.5 text-sm text-slate-500">{t.rich("claimAmount", { amount, b: (c) => <b className="text-emerald-600">{c}</b> })}</p>}
        <div className="mt-4">{children}<PayoutFields saved={saved} /></div>
        {state?.error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{state.error}</p>}
        <button type="submit" disabled={pending} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-white disabled:opacity-60">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} {t("submitClaim")}
        </button>
      </form>
    </div>,
    document.body,
  );
}

export function ClaimButton({ eventId, enabled, label, saved = null, amount }: { eventId: number; enabled: boolean; label: string; saved?: SavedPayout; amount?: string }) {
  const t = useTranslations("events.forms");
  const [state, action, pending] = useActionState(claimSaldoEvent, null);
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)} disabled={!enabled || pending} className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white disabled:opacity-50">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} {label}
      </button>
      {!open && note(state)}
      <ClaimDialog open={open} onClose={() => setOpen(false)} title={t("claimTitle")} amount={amount} saved={saved} pending={pending} state={state} action={action}>
        <input type="hidden" name="eventId" value={eventId} />
      </ClaimDialog>
    </div>
  );
}

/** Tombol klaim semua saldo event di kartu saldo dashboard (gaya putih di atas gradient). */
export function ClaimAllButton({ enabled, hint, saved = null, amount }: { enabled: boolean; hint: string; saved?: SavedPayout; amount?: string }) {
  const t = useTranslations("events.forms");
  const [state, action, pending] = useActionState(claimAllSaldoEvent, null);
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2.5">
      <ClaimDialog open={open} onClose={() => setOpen(false)} title={t("claimAllTitle")} amount={amount} saved={saved} pending={pending} state={state} action={action}>{null}</ClaimDialog>
      <button type="button" onClick={() => setOpen(true)} disabled={!enabled || pending} className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-brand-600 transition hover:bg-white/90 disabled:bg-white/20 disabled:text-white/70">
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {t("claim")}
      </button>
      {state?.error ? <p className="mt-1.5 text-[10.5px] leading-snug text-white">{state.error}</p>
        : state?.message ? <p className="mt-1.5 text-[10.5px] leading-snug text-white">{state.message}</p>
        : <p className="mt-1.5 text-[10.5px] leading-snug text-white/70">{hint}</p>}
    </div>
  );
}
