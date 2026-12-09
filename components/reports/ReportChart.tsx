"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });

export function ReportChart({ type, data, kind, title }: { type: "line" | "bar"; data: { label: string; value: number }[]; kind: "num" | "rp"; title: string }) {
  const fmt = (v: number) => (kind === "rp" ? idr.format(v) : v.toLocaleString("id-ID"));
  if (data.length === 0) return <div className="grid h-56 place-items-center text-sm text-slate-400">Tidak ada data untuk grafik.</div>;
  const common = (
    <>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
      <YAxis tickFormatter={(v) => short.format(v)} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} width={48} />
      <Tooltip formatter={(v: number) => [fmt(v), title]} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
    </>
  );
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer>
        {type === "line" ? (
          <LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            {common}
            <Line type="monotone" dataKey="value" stroke="#3A5ADB" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
          </LineChart>
        ) : (
          <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            {common}
            <Bar dataKey="value" fill="#3A5ADB" radius={[6, 6, 0, 0]} maxBarSize={36} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
