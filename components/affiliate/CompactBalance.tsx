"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Megaphone, Ticket, Wallet } from "lucide-react";
import type { BalanceData } from "@/components/affiliate/BalanceCards";

const KEY = "katsm_hide_balance";
const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);

/** Kartu saldo ringkas: dua nominal dalam satu baris, tanpa tombol klaim. */
export function CompactBalance({ data }: { data: BalanceData }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* abaikan */ } }, []);
  const toggle = () => setHidden((h) => { const n = !h; try { localStorage.setItem(KEY, n ? "1" : "0"); } catch { /* abaikan */ } return n; });
  const show = (n: number) => (hidden ? "Rp ••••" : rp(n));
  const total = data.program.balance + data.event.balance;
  const tile = (Icon: typeof Wallet, label: string, amount: string, accent: string) => (
    <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/[.14] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,.3)] backdrop-blur-xl">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${accent}`}><Icon className="h-[18px] w-[18px]" strokeWidth={2.1} /></span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-[10.5px] text-white/75">{label}</p>
        <p className="mt-0.5 truncate text-[15px] font-extrabold tracking-tight">{amount}</p>
      </div>
    </div>
  );
  return (
    <section className="card-edge relative overflow-hidden rounded-3xl bg-primary p-4 text-white shadow-[0_18px_40px_-18px_rgba(54,90,221,.75)] lg:rounded-md">
      <span className="pointer-events-none absolute -right-12 -top-14 h-44 w-44 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute right-16 top-6 h-16 w-16 rounded-full border border-white/15" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white/85"><Wallet className="h-4 w-4" strokeWidth={2.1} />Saldo Anda</p>
          <button type="button" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"} className="grid h-8 w-8 place-items-center rounded-full bg-white/15 backdrop-blur transition hover:bg-white/25 active:scale-95">
            {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-2 text-[11px] text-white/70">Total saldo</p>
        <p className="truncate text-[30px] font-extrabold leading-none tracking-tight">{show(total)}</p>
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          {tile(Megaphone, "Saldo Iklan (Ads)", show(data.program.balance), "bg-amber-200 text-amber-800")}
          {tile(Ticket, `Event · ${hidden ? "•" : data.event.tickets} tiket`, show(data.event.balance), "bg-white text-primary")}
        </div>
      </div>
    </section>
  );
}
