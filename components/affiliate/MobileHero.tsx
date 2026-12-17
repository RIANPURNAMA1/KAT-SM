"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Ticket, Wallet } from "lucide-react";
import type { BalanceData } from "@/components/affiliate/BalanceCards";
import { useTranslations } from "next-intl";

const KEY = "katsm_hide_balance"; // sama dengan kartu saldo desktop
const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);
const MASK = "Rp ••••••";

/** Hero beranda mobile (ala aplikasi dompet): total saldo besar + dua kartu saldo kaca. */
export function MobileHero({ data }: { data: BalanceData }) {
  const t = useTranslations("dashboard.balance");
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* abaikan */ } }, []);
  const toggle = () => setHidden((h) => { const n = !h; try { localStorage.setItem(KEY, n ? "1" : "0"); } catch { /* abaikan */ } return n; });
  const show = (n: number) => (hidden ? MASK : rp(n));
  const total = data.program.balance + data.event.balance;

  return (
    <section className="rv relative overflow-hidden rounded-[30px] bg-gradient-to-br from-primary-700 via-primary to-brand-400 p-5 text-white shadow-[0_18px_40px_-16px_rgba(2,91,149,.7)]">
      <span className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute right-6 top-24 h-16 w-16 rounded-full bg-white/10" />

      <div className="relative flex items-center justify-between">
        <p className="text-[13px] font-medium text-white/80">{t("totalYourBalance")}</p>
        <button type="button" onClick={toggle} aria-pressed={hidden} aria-label={hidden ? t("showBalance") : t("hideBalance")} className="grid h-9 w-9 place-items-center rounded-full bg-white/15 backdrop-blur active:scale-95">
          {hidden ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
        </button>
      </div>
      <p className="relative mt-1 truncate text-[34px] font-extrabold leading-tight tracking-tight">{show(total)}</p>

      <div className="relative mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-white/30 bg-white/15 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.35)] backdrop-blur-xl backdrop-saturate-150">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20"><Wallet className="h-4 w-4" /></span>
          <p className="mt-2 text-[11px] text-white/75">{t("adsBalanceAds")}</p>
          <p className="truncate text-[15px] font-bold">{show(data.program.balance)}</p>
        </div>
        <div className="rounded-2xl border border-white/30 bg-white/15 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.35)] backdrop-blur-xl backdrop-saturate-150">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20"><Ticket className="h-4 w-4" /></span>
          <p className="mt-2 text-[11px] text-white/75">{t("eventBalanceTickets", { tickets: hidden ? "•••" : String(data.event.tickets) })}</p>
          <p className="truncate text-[15px] font-bold">{show(data.event.balance)}</p>
        </div>
      </div>
    </section>
  );
}
