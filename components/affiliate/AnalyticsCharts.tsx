"use client";

import { Area, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLocale, useTranslations } from "next-intl";
import { compact as fmtCompact } from "@/lib/format";

const BLUE = "#025B95";
const CYAN = "#22B8E0";
const GREEN = "#10B981";
const ORANGE = "#FB923C";
const axis = { fontSize: 10, fill: "#64748B" };
const fmtRp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);

/** Tren klik, leads, dan transaksi lunas per hari. */
export function TrafficTrendChart({ data }: { data: { label: string; clicks: number; leads: number; paid: number }[] }) {
  const t = useTranslations("dashboard.analytics");
  return (
    <ResponsiveContainer width="100%" height={230}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="affClicks" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BLUE} stopOpacity={0.2} />
            <stop offset="100%" stopColor={BLUE} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#EEF1F5" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} interval="preserveStartEnd" minTickGap={18} />
        <YAxis tickLine={false} axisLine={false} tick={axis} allowDecimals={false} width={44} />
        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
        <Area type="monotone" dataKey="clicks" name={t("clicks")} stroke={BLUE} strokeWidth={2} fill="url(#affClicks)" />
        <Line type="monotone" dataKey="leads" name={t("leads")} stroke={CYAN} strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="paid" name={t("paid")} stroke={GREEN} strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Biaya iklan (batang) dan leads iklan (garis) per hari. */
export function AdSpendChart({ data }: { data: { label: string; spend: number; leads: number }[] }) {
  const t = useTranslations("dashboard.analytics");
  const locale = useLocale();
  const compact = (n: number) => fmtCompact(n, locale);
  const spendName = t("spend");
  return (
    <ResponsiveContainer width="100%" height={200}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#EEF1F5" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} interval="preserveStartEnd" minTickGap={18} />
        <YAxis yAxisId="rp" tickLine={false} axisLine={false} tick={axis} tickFormatter={compact} width={48} />
        <YAxis yAxisId="n" orientation="right" hide allowDecimals={false} />
        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number, n: string) => (n === spendName ? fmtRp(v) : v)} />
        <Bar yAxisId="rp" dataKey="spend" name={spendName} fill={ORANGE} radius={[3, 3, 0, 0]} />
        <Line yAxisId="n" type="monotone" dataKey="leads" name={t("leads")} stroke={BLUE} strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
