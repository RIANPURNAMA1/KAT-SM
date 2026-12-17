"use client";

import { useState } from "react";
import { Award, Crown, Medal, Sparkles, Trophy, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";

const box = "rounded-xl border border-slate-200/80 bg-white p-4 shadow-card";
const seg = (on: boolean) => `rounded-full px-3 py-1 text-[11px] font-semibold transition ${on ? "bg-primary text-white" : "text-ink-500 hover:text-ink"}`;

function Toggle<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="inline-flex rounded-full bg-slate-100 p-0.5">
      {items.map(([k, l]) => <button key={k} type="button" onClick={() => onChange(k)} className={seg(value === k)} aria-pressed={value === k}>{l}</button>)}
    </div>
  );
}

const SectionHead = ({ icon: I, title, sub }: { icon: typeof Trophy; title: string; sub: string }) => (
  <div className="mb-3 flex items-start gap-2.5">
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary"><I className="h-[18px] w-[18px]" /></span>
    <div><h2 className="text-[15px] font-bold leading-tight text-ink">{title}</h2><p className="text-[11.5px] text-ink-500">{sub}</p></div>
  </div>
);

const TIERS = [
  { name: "Platinum", note: "tierPlatinum", tone: "from-slate-200 to-slate-100 text-slate-700", Icon: Crown },
  { name: "Gold", note: "tierGold", tone: "from-amber-200 to-amber-50 text-amber-700", Icon: Medal },
  { name: "Silver", note: "tierSilver", tone: "from-slate-100 to-white text-slate-500", Icon: Medal },
];

export function MainDashboard() {
  const t = useTranslations("dashboard.leaderboard");
  const tc = useTranslations("common");
  const [period, setPeriod] = useState<"bulanan" | "tahunan">("bulanan");
  const [metric, setMetric] = useState<"unit" | "omzet">("unit");
  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-ink md:text-[30px]">{t("title")}</h1>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-700"><Sparkles className="h-3 w-3" /> {tc("comingSoon")}</span>
        </div>
        <p className="mt-1 text-[13px] text-ink-500">{t("intro")}</p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {/* Top 10 Sales Board */}
        <section className={box}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <SectionHead icon={Trophy} title={t("top10")} sub={t("top10Sub")} />
            <div className="flex flex-wrap gap-1.5">
              <Toggle value={period} onChange={setPeriod} items={[["bulanan", t("monthly")], ["tahunan", t("yearly")]]} />
              <Toggle value={metric} onChange={setMetric} items={[["unit", t("unit")], ["omzet", t("revenue")]]} />
            </div>
          </div>
          <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200/70">
            {Array.from({ length: 10 }, (_, i) => (
              <li key={i} className="flex items-center gap-3 px-3 py-2">
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i < 3 ? "bg-primary text-white" : "bg-slate-100 text-slate-500"}`}>{i + 1}</span>
                <span className="h-2.5 flex-1 rounded-full bg-slate-100" />
                <span className="shrink-0 text-xs font-semibold text-ink-500">— {metric === "unit" ? t("unitLower") : t("revenueLower")}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-center text-xs text-ink-500">{period === "bulanan" ? t("noDataMonth") : t("noDataYear")}</p>
        </section>

        {/* Top Income Board */}
        <section className={box}>
          <SectionHead icon={Crown} title={t("topIncome")} sub={t("topIncomeSub")} />
          <div className="space-y-2.5">
            {TIERS.map((tier) => (
              <div key={tier.name} className="rounded-xl border border-slate-200/70 p-3">
                <div className="flex items-center gap-2.5">
                  <span className={`grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br ${tier.tone}`}><tier.Icon className="h-[18px] w-[18px]" /></span>
                  <div><p className="text-sm font-bold text-ink">{tier.name}</p><p className="text-[11px] text-ink-500">{t(tier.note)}</p></div>
                </div>
                <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-center text-xs text-ink-500">{t("noMemberTier")}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Leaderboard */}
      <section className={box}>
        <SectionHead icon={Medal} title={t("title")} sub={t("leaderboardSub")} />
        <div className="flex items-center gap-2"><h3 className="text-sm font-bold text-ink">{t("wallOfFame")}</h3><span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10.5px] font-semibold text-primary">{t("rankAbove")}</span></div>
        <div className="mt-2.5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex flex-col items-center rounded-xl border border-slate-200/70 bg-slate-50 p-3 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-white text-slate-300 shadow-sm"><UserRound className="h-7 w-7" /></span>
              <p className="mt-2 text-[13px] font-semibold text-ink">{t("name")}</p>
              <p className="text-[11px] font-medium text-primary">{t("rank")}</p>
              <p className="text-[11px] text-ink-500">{t("city")}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2"><h3 className="text-sm font-bold text-ink">{t("nameList")}</h3><span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10.5px] font-semibold text-primary">1A – 5A</span></div>
        <p className="mt-2 rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-ink-500">{t("noRankData")}</p>
      </section>

      {/* Award */}
      <section className={box}>
        <SectionHead icon={Award} title={t("award")} sub={t("awardSub")} />
        <div className="grid gap-3 sm:grid-cols-2">
          {["Best New Member", "Best Educator"].map((n) => (
            <div key={n} className="flex items-center gap-3 rounded-xl border border-slate-200/70 p-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-600"><Award className="h-5 w-5" /></span>
              <div><p className="text-sm font-bold text-ink">{n}</p><p className="text-xs text-ink-500">{t("noWinner")}</p></div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
