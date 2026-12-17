"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { BalanceData } from "@/components/affiliate/BalanceCards";
import { useTranslations } from "next-intl";

const KEY = "katsm_hide_balance";
const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);

/** Kartu saldo ringkas: total di atas, rincian iklan & event sebagai daftar, bar porsi di antaranya. */
export function CompactBalance({ data }: { data: BalanceData }) {
  const t = useTranslations("dashboard.balance");
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* abaikan */ } }, []);
  const toggle = () => setHidden((h) => { const n = !h; try { localStorage.setItem(KEY, n ? "1" : "0"); } catch { /* abaikan */ } return n; });
  const show = (n: number) => (hidden ? "Rp ••••••" : rp(n));
  const ads = data.program.balance;
  const event = data.event.balance;
  const total = ads + event;
  // Porsi iklan vs event; bila keduanya 0 bar tampil abu-abu penuh.
  const adsPct = total > 0 ? Math.round((ads / total) * 100) : 0;

  const Row = ({ dot, label, note, amount }: { dot: string; label: string; note: string; amount: number }) => (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className={`mt-[5px] h-2 w-2 shrink-0 rounded-full ${dot}`} />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-slate-800">{label}</p>
          <p className="truncate text-[11.5px] text-slate-500">{note}</p>
        </div>
      </div>
      <p className="shrink-0 text-[14px] font-semibold tabular-nums text-slate-900">{show(amount)}</p>
    </div>
  );

  return (
    <section className="dcard rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-slate-700">{t("yourBalance")}</p>
        <button type="button" onClick={toggle} aria-pressed={hidden}
          className="-mr-1.5 inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-medium text-slate-500 transition hover:bg-slate-100 active:scale-95">
          {hidden ? <><Eye className="h-3.5 w-3.5" /> {t("show")}</> : <><EyeOff className="h-3.5 w-3.5" /> {t("hide")}</>}
        </button>
      </div>

      <p className="mt-2 truncate text-[28px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">{show(total)}</p>
      <p className="mt-1.5 text-[11.5px] text-slate-500">{t("totalNote")}</p>

      <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        {total > 0 && <>
          <span className="h-full bg-primary" style={{ width: `${adsPct}%` }} />
          <span className="h-full bg-amber-400" style={{ width: `${100 - adsPct}%` }} />
        </>}
      </div>

      <div className="mt-1 divide-y divide-slate-100">
        <Row dot="bg-primary" label={t("adsLabel")} note={t("adsNote")} amount={ads} />
        <Row dot="bg-amber-400" label={t("eventLabel")} note={t("ticketsSoldCount", { count: hidden ? "•" : String(data.event.tickets) })} amount={event} />
      </div>
    </section>
  );
}
