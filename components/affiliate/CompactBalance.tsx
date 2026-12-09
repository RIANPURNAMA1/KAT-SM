"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { BalanceData } from "@/components/affiliate/BalanceCards";

const KEY = "katsm_hide_balance";
const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);

/** Kartu saldo ringkas: dua nominal dalam satu baris, tanpa tombol klaim. */
export function CompactBalance({ data }: { data: BalanceData }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* abaikan */ } }, []);
  const toggle = () => setHidden((h) => { const n = !h; try { localStorage.setItem(KEY, n ? "1" : "0"); } catch { /* abaikan */ } return n; });
  const show = (n: number) => (hidden ? "Rp ••••" : rp(n));
  return (
    <section className="rounded-2xl lg:rounded-md bg-gradient-to-br from-primary-700 via-primary to-brand-400 px-4 py-3 text-white shadow-card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-white/85">Saldo Anda</p>
        <button type="button" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"} className="grid h-7 w-7 place-items-center rounded-full bg-white/15 active:scale-95">
          {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-3">
        <div className="min-w-0"><p className="text-[10.5px] text-white/70">Saldo Iklan (Ads)</p><p className="truncate text-base font-bold leading-tight">{show(data.program.balance)}</p></div>
        <div className="min-w-0"><p className="text-[10.5px] text-white/70">Event · {hidden ? "•" : data.event.tickets} tiket</p><p className="truncate text-base font-bold leading-tight">{show(data.event.balance)}</p></div>
      </div>
    </section>
  );
}
