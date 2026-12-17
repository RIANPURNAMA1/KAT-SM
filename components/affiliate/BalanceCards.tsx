"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Ticket, Wallet } from "lucide-react";
import { ClaimAllButton, type SavedPayout } from "@/components/affiliate/EventTicketForms";
import { rupiah } from "@/lib/format";
import { useTranslations } from "next-intl";

const KEY = "katsm_hide_balance";
const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);
const MASK = "Rp ••••••";

type Line = { label: string; value: string };
export interface BalanceData {
  program: { balance: number; lines: { label: string; amount: number }[] };
  event: { balance: number; tickets: number; claimable: boolean; pending: number; payout?: SavedPayout };
}

/** Kartu saldo ala aplikasi bank: nominal bisa disembunyikan/ditampilkan (pilihan diingat di perangkat). */
export function BalanceCards({ data }: { data: BalanceData }) {
  const t = useTranslations("dashboard.balance");
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* abaikan */ } }, []);
  const toggle = () => setHidden((h) => { const n = !h; try { localStorage.setItem(KEY, n ? "1" : "0"); } catch { /* abaikan */ } return n; });
  const show = (n: number) => (hidden ? MASK : rp(n));

  const program: Line[] = data.program.lines.map((l) => ({ label: l.label, value: show(l.amount) }));
  const Tile = ({ icon: Icon, title, amount, lines, tone, footer }: { icon: typeof Wallet; title: string; amount: string; lines: Line[]; tone: string; footer?: React.ReactNode }) => (
    <div className="min-w-0 flex-1 rounded-2xl bg-white/10 p-3 lg:rounded-md sm:p-4">
      <div className="flex items-center gap-2 text-[11.5px] font-medium text-white/80 sm:text-xs">
        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${tone}`}><Icon className="h-3.5 w-3.5" strokeWidth={2} /></span>
        <span className="truncate">{title}</span>
      </div>
      <p className="mt-2 truncate text-[19px] font-bold tracking-tight sm:text-2xl">{amount}</p>
      <dl className="mt-2 space-y-0.5">
        {lines.map((l) => (
          <div key={l.label} className="flex items-baseline justify-between gap-2 text-[10.5px] text-white/70 sm:text-[11px]">
            <dt className="truncate">{l.label}</dt><dd className="shrink-0 font-medium text-white/90">{l.value}</dd>
          </div>
        ))}
      </dl>
      {footer}
    </div>
  );

  return (
    <div className="card-edge relative overflow-hidden rounded-[26px] bg-gradient-to-br lg:rounded-md from-primary-700 via-primary to-brand-400 p-3 text-white shadow-card sm:p-4">
      <span className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-white/10" />
      <div className="relative mb-2.5 flex items-center justify-between gap-2 px-1">
        <p className="text-sm font-semibold tracking-tight sm:text-[15px]">{t("yourBalance")}</p>
        <button
          type="button" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? t("showBalance") : t("hideBalance")}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-medium text-white backdrop-blur transition hover:bg-white/25"
        >
          {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          <span className="hidden sm:inline">{hidden ? t("show") : t("hide")}</span>
        </button>
      </div>
      <div className="relative grid grid-cols-2 gap-2.5 sm:gap-3">
        <Tile icon={Wallet} title={t("programBalance")} amount={show(data.program.balance)} lines={program} tone="bg-white/20" />
        <Tile
          icon={Ticket} title={t("eventBalance")} amount={show(data.event.balance)} tone="bg-white/20"
          lines={[{ label: t("ticketsSold"), value: hidden ? "•••" : String(data.event.tickets) }]}
          footer={<ClaimAllButton saved={data.event.payout ?? null} amount={rupiah(data.event.balance)} enabled={data.event.claimable} hint={data.event.claimable ? t("claimReady") : data.event.pending > 0 ? t("claimPending") : t("claimLater")} />}
        />
      </div>
    </div>
  );
}
