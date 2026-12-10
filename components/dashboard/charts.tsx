"use client";

import { useState } from "react";
import {
  Area, ComposedChart, CartesianGrid, Cell, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const BLUE = "#365ADD";
const CYAN = "#22B8E0";
const MINT = "#A7D8D0";
const fmtRp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);
const compact = (n: number) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Gauge setengah lingkaran: segmen join (biru), menunggu (cyan), sisa (abu bergaris). */
export function GaugeChart({ value, label, segments }: { value: string; label: string; segments: { v: number; color: string }[] }) {
  const total = segments.reduce((a, s) => a + s.v, 0) || 1;
  const r = 80, cx = 100, cy = 100, sw = 34;
  let start = Math.PI;
  const arcs = segments.map((s, i) => {
    const sweep = (s.v / total) * Math.PI;
    const end = start + sweep;
    const gap = sweep > 0.08 ? 0.03 : 0;
    const a0 = start + (i === 0 ? 0 : gap), a1 = end;
    const p = (a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    start = end;
    return { d: `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`, color: s.color, v: s.v };
  });
  return (
    <div className="relative mx-auto w-full max-w-[260px]">
      <svg viewBox="0 0 200 112" className="w-full">
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#EEF1F5" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#D5DBE3" strokeWidth="2" />
          </pattern>
          <linearGradient id="gBlue" x1="0" x2="1">
            <stop offset="0" stopColor="#2F49B8" /><stop offset="1" stopColor={BLUE} />
          </linearGradient>
        </defs>
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="url(#hatch)" strokeWidth={sw} />
        {arcs.map((a, i) => a.v > 0 && <path key={i} d={a.d} fill="none" stroke={a.color} strokeWidth={sw} />)}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <div className="text-3xl font-bold text-slate-900">{value}</div>
        <div className="text-[11px] font-medium text-slate-500">{label}</div>
      </div>
    </div>
  );
}

type Month = { key: string; label: string; revenue: number; sales: number; leads: number };

function GrowthTooltip({ active, payload }: { active?: boolean; payload?: { payload: Month }[] }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  const total = m.sales + m.leads || 1;
  return (
    <div className="w-48 rounded-md border border-slate-200 bg-white p-3 text-xs shadow-xl">
      <p className="font-semibold text-slate-700">{new Date(m.key + "-01").toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{fmtRp(m.revenue)}</p>
      <p className="text-[10px] text-slate-400">Revenue</p>
      <div className="mt-2 flex h-1.5 overflow-hidden rounded-full">
        <span style={{ width: `${(m.sales / total) * 100}%`, background: BLUE }} />
        <span style={{ width: `${(m.leads / total) * 100}%`, background: CYAN }} />
      </div>
      <div className="mt-1.5 flex gap-3 text-[10px] text-slate-500">
        <span><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: BLUE }} />{m.sales} join</span>
        <span><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: CYAN }} />{m.leads} leads</span>
      </div>
    </div>
  );
}

/** Grafik penjualan (revenue) & pertumbuhan leads 12 bulan. */
export function GrowthChart({ data }: { data: Month[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BLUE} stopOpacity={0.18} />
            <stop offset="100%" stopColor={BLUE} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#EEF1F5" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748B" }} />
        <YAxis yAxisId="rp" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748B" }} tickFormatter={compact} width={48} />
        <YAxis yAxisId="n" orientation="right" hide />
        <Tooltip content={<GrowthTooltip />} cursor={{ stroke: BLUE, strokeDasharray: "3 3" }} />
        <Area yAxisId="rp" type="monotone" dataKey="revenue" stroke={BLUE} strokeWidth={2.5} fill="url(#rev)" activeDot={{ r: 5, fill: BLUE, stroke: "#fff", strokeWidth: 2 }} />
        <Line yAxisId="n" type="monotone" dataKey="leads" stroke={CYAN} strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Heatmap aktivitas leads: kolom = hari, baris = blok 3 jam. */
export function ActivityHeatmap({ cells }: { cells: { dow: number; blk: number; cnt: number }[] }) {
  const days = [["Sen", 2], ["Sel", 3], ["Rab", 4], ["Kam", 5], ["Jum", 6], ["Sab", 7], ["Min", 1]] as const;
  const blocks = [7, 6, 5, 4, 3, 2, 1, 0];
  const max = Math.max(1, ...cells.map((c) => c.cnt));
  const [hover, setHover] = useState<string | null>(null);
  const color = (n: number) => {
    if (n === 0) return "#EEF3FB";
    const t = n / max;
    if (t > 0.75) return "#365ADD";
    if (t > 0.5) return "#5B8EF8";
    if (t > 0.25) return "#22B8E0";
    return "#A9CBE0";
  };
  return (
    <div>
      <div className="grid grid-cols-[34px_repeat(7,1fr)] gap-1">
        {blocks.map((b) => (
          <Row key={b} b={b} />
        ))}
        <span />
        {days.map(([d]) => <span key={d} className="pt-1 text-center text-[11px] font-medium text-slate-500">{d}</span>)}
      </div>
      <p className="mt-2 h-4 text-center text-[11px] text-slate-500">{hover ?? "Arahkan kursor ke kotak untuk detail"}</p>
    </div>
  );
  function Row({ b }: { b: number }) {
    return (
      <>
        <span className="pr-1 text-right text-[10px] leading-6 text-slate-400">{String(b * 3).padStart(2, "0")}:00</span>
        {days.map(([d, dow]) => {
          const n = cells.find((c) => c.dow === dow && c.blk === b)?.cnt ?? 0;
          return (
            <span
              key={d}
              onMouseEnter={() => setHover(`${d}, ${String(b * 3).padStart(2, "0")}:00–${String(b * 3 + 2).padStart(2, "0")}:59 · ${n} leads`)}
              onMouseLeave={() => setHover(null)}
              className="h-6 rounded-[5px] transition hover:ring-2 hover:ring-brand-300"
              style={{ background: color(n) }}
            />
          );
        })}
      </>
    );
  }
}

const PIE_COLORS = [BLUE, CYAN, MINT, "#8CB3FD", "#F59E0B", "#E2E8F0"];

export function DonutChart({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  if (total === 0) return <div className="grid h-[200px] place-items-center text-sm text-slate-400">Belum ada data</div>;
  return (
    <div>
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={0} outerRadius={90} paddingAngle={2} stroke="#fff" strokeWidth={2}
            label={({ percent, cx, cy, midAngle, outerRadius }) => {
              if (!percent || percent < 0.07) return null;
              const R = Math.PI / 180, rr = (outerRadius as number) * 0.62;
              const x = (cx as number) + rr * Math.cos(-(midAngle as number) * R), y = (cy as number) + rr * Math.sin(-(midAngle as number) * R);
              return <text x={x} y={y} fill="#fff" fontSize={percent > 0.3 ? 18 : 11} fontWeight={700} textAnchor="middle" dominantBaseline="central">{Math.round(percent * 100)}%</text>;
            }}
            labelLine={false}
          >
            {data.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
          </Pie>
          <Tooltip formatter={(v: number, n: string) => [`${v} leads`, n]} />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1">
        {data.map((d, i) => (
          <span key={d.name} className="flex items-center gap-1.5 text-[11px] text-slate-600">
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />{d.name}
          </span>
        ))}
      </div>
    </div>
  );
}

// ====================================================================
// Komponen gaya baru (referensi "Project Dashboard")
// ====================================================================

/** Donat tebal dengan isian bergaris. */
export function StripedDonut({ segments }: { segments: { label: string; value: number; color: string }[] }) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  const R = 62, r = 38, cx = 80, cy = 80;
  let a0 = -Math.PI / 2;
  const arc = (start: number, end: number) => {
    const large = end - start > Math.PI ? 1 : 0;
    const p = (rad: number, a: number) => `${cx + rad * Math.cos(a)} ${cy + rad * Math.sin(a)}`;
    return `M ${p(R, start)} A ${R} ${R} 0 ${large} 1 ${p(R, end)} L ${p(r, end)} A ${r} ${r} 0 ${large} 0 ${p(r, start)} Z`;
  };
  return (
    <svg viewBox="0 0 160 160" className="mx-auto h-[150px] w-[150px]">
      <defs>
        {segments.map((s, i) => (
          <pattern key={i} id={`dstripe${i}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="5" fill={s.color} />
            <line x1="0" y1="0" x2="0" y2="5" stroke="rgba(255,255,255,.35)" strokeWidth="2" />
          </pattern>
        ))}
        <pattern id="dstripe-empty" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" fill="#EEF1F6" />
          <line x1="0" y1="0" x2="0" y2="5" stroke="#E2E6EE" strokeWidth="2" />
        </pattern>
      </defs>
      {total === 0 ? (
        <path d={arc(-Math.PI / 2, Math.PI * 1.5 - 0.0001)} fill="url(#dstripe-empty)" />
      ) : (
        segments.map((s, i) => {
          if (s.value <= 0) return null;
          const sweep = (s.value / total) * Math.PI * 2;
          const start = a0, end = a0 + sweep - (sweep < Math.PI * 2 ? 0.02 : 0.0001);
          a0 += sweep;
          return <path key={i} d={arc(start, end)} fill={`url(#dstripe${i})`} />;
        })
      )}
    </svg>
  );
}

type IE = { label: string; key: string; revenue: number; spend: number };

function IETooltip({ active, payload }: { active?: boolean; payload?: { payload: IE }[] }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  return (
    <div className="rounded-md border border-slate-200 bg-white/95 px-3 py-2 text-[11px] shadow-soft">
      <p className="mb-1 font-semibold text-ink">{new Date(m.key + "-01").toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</p>
      <p className="flex items-center gap-1.5 text-ink-700"><i className="h-2 w-2 rounded-full" style={{ background: BLUE }} />Revenue: <b>{fmtRp(m.revenue)}</b></p>
      <p className="flex items-center gap-1.5 text-ink-700"><i className="h-2 w-2 rounded-full bg-orange-400" />Belanja iklan: <b>{fmtRp(m.spend)}</b></p>
    </div>
  );
}

/** Revenue vs belanja iklan per bulan, area bergaris (gaya "Income vs Expense"). */
export function IncomeSpendChart({ data }: { data: IE[] }) {
  return (
    <ResponsiveContainer width="100%" height={190}>
      <ComposedChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <pattern id="hBlue" width="6" height="4" patternUnits="userSpaceOnUse">
            <rect width="6" height="4" fill="rgba(47,111,237,.05)" />
            <line x1="0" y1="0.5" x2="6" y2="0.5" stroke="rgba(47,111,237,.22)" strokeWidth="1" />
          </pattern>
          <pattern id="hOrange" width="6" height="4" patternUnits="userSpaceOnUse">
            <rect width="6" height="4" fill="rgba(251,146,60,.06)" />
            <line x1="0" y1="0.5" x2="6" y2="0.5" stroke="rgba(251,146,60,.35)" strokeWidth="1" />
          </pattern>
        </defs>
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#5B6170" }} interval="preserveStartEnd" />
        <YAxis yAxisId="a" hide domain={[0, (max: number) => Math.max(1, max) * 1.15]} />
        <YAxis yAxisId="b" hide domain={[0, (max: number) => Math.max(1, max) * 2.4]} />
        <Tooltip content={<IETooltip />} cursor={{ stroke: "#9AA3B2", strokeDasharray: "3 3" }} />
        <Area yAxisId="a" type="monotone" dataKey="revenue" stroke={BLUE} strokeWidth={1.8} fill="url(#hBlue)" activeDot={{ r: 4, fill: "#fff", stroke: BLUE, strokeWidth: 2 }} />
        <Area yAxisId="b" type="monotone" dataKey="spend" stroke="#FB923C" strokeWidth={1.8} fill="url(#hOrange)" activeDot={{ r: 4, fill: "#fff", stroke: "#FB923C", strokeWidth: 2 }} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
