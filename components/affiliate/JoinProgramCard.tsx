"use client";

import { useState } from "react";
import { BarChart3, Briefcase, CalendarDays, List, Users } from "lucide-react";
import type { JoinData, JoinRow } from "@/lib/services/join-program";

const n = (v: number) => new Intl.NumberFormat("id-ID").format(v);

function Branch({ icon: Icon, title, rows, total, empty, event }: { icon: typeof Users; title: string; rows: JoinRow[]; total: number; empty: string; event?: boolean }) {
  return (
    <div className="rounded-2xl border border-white/30 bg-white/15 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.35)] backdrop-blur-xl backdrop-saturate-150 sm:p-4">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20"><Icon className="h-4 w-4" /></span>
        <p className="flex-1 text-[13px] font-semibold">{title}</p>
        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">{n(total)}</span>
      </div>
      {rows.length === 0 ? <p className="mt-2 pl-10 text-[11px] text-white/70">{empty}</p> : (
        <ul className="relative mt-2 ml-4 space-y-2 border-l border-white/30 pl-4">
          {rows.map((r) => (
            <li key={r.id} className="relative">
              <span className="absolute -left-4 top-3 h-px w-3 bg-white/30" />
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-[12.5px] font-medium">{r.code ? <span className="mr-1 rounded bg-white/20 px-1.5 py-px text-[10px] font-bold">{r.code}</span> : null}{r.name}</p>
                <b className="shrink-0 text-sm">{n(r.join)}</b>
              </div>
              {event
                ? <p className="text-[10.5px] text-white/70">{n(r.tickets ?? 0)} tiket terjual</p>
                : <p className="text-[10.5px] text-white/70">{n(r.clicks ?? 0)} klik · {n(r.leads ?? 0)} leads</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Kartu "Data Join Program": total peserta yang join sampai bayar, bercabang per program & event. */
function Bar({ label, value, max, tone }: { label: string; value: number; max: number; tone: string }) {
  return (
    <div className="flex items-center gap-2 text-[10.5px]">
      <span className="w-12 shrink-0 text-white/75">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15"><div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(value > 0 ? 4 : 0, (value / max) * 100)}%` }} /></div>
      <b className="w-8 shrink-0 text-right text-xs">{n(value)}</b>
    </div>
  );
}

/** Tampilan grafik: batang per program (klik / leads / join) dan per event (join / tiket). */
function Charts({ data }: { data: JoinData }) {
  const pMax = Math.max(1, ...data.programs.flatMap((r) => [r.clicks ?? 0, r.leads ?? 0, r.join]));
  const eMax = Math.max(1, ...data.events.flatMap((r) => [r.join, r.tickets ?? 0]));
  const group = (title: string, icon: typeof Users, children: React.ReactNode, empty: string, has: boolean) => {
    const Icon = icon;
    return (
      <div className="rounded-2xl border border-white/30 bg-white/15 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.35)] backdrop-blur-xl backdrop-saturate-150 sm:p-4">
        <div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-full bg-white/20"><Icon className="h-4 w-4" /></span><p className="text-[13px] font-semibold">{title}</p></div>
        {has ? <div className="mt-3 space-y-4">{children}</div> : <p className="mt-2 pl-10 text-[11px] text-white/70">{empty}</p>}
      </div>
    );
  };
  return (
    <div className="mt-4 grid gap-2.5 lg:grid-cols-2">
      {group("Grafik Program", Briefcase, data.programs.map((r) => (
        <div key={r.id} className="space-y-1.5">
          <p className="truncate text-[12.5px] font-medium">{r.code ? <span className="mr-1 rounded bg-white/20 px-1.5 py-px text-[10px] font-bold">{r.code}</span> : null}{r.name}</p>
          <Bar label="Klik" value={r.clicks ?? 0} max={pMax} tone="bg-sky-300" />
          <Bar label="Leads" value={r.leads ?? 0} max={pMax} tone="bg-amber-300" />
          <Bar label="Join" value={r.join} max={pMax} tone="bg-emerald-300" />
        </div>
      )), "Belum ada program yang diambil.", data.programs.length > 0)}
      {group("Grafik Event", CalendarDays, data.events.map((r) => (
        <div key={r.id} className="space-y-1.5">
          <p className="truncate text-[12.5px] font-medium">{r.name}</p>
          <Bar label="Join" value={r.join} max={eMax} tone="bg-emerald-300" />
          <Bar label="Tiket" value={r.tickets ?? 0} max={eMax} tone="bg-violet-300" />
        </div>
      )), "Belum ada pembelian tiket lewat link Anda.", data.events.length > 0)}
    </div>
  );
}

export function JoinProgramCard({ data, analyticsButton }: { data: JoinData; analyticsButton?: boolean }) {
  const [chart, setChart] = useState(false);
  const progTotal = data.programs.reduce((a, r) => a + r.join, 0);
  const evTotal = data.events.reduce((a, r) => a + r.join, 0);
  return (
    <section className="rv relative overflow-hidden rounded-[30px] bg-gradient-to-br from-primary-700 via-primary to-brand-400 p-5 text-white shadow-[0_18px_40px_-16px_rgba(58,90,219,.7)] lg:rounded-md lg:p-5">
      <span className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-white/10" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-medium text-white/80">Data Join Program</p>
          <button type="button" onClick={() => setChart((c) => !c)} aria-pressed={chart} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold backdrop-blur transition hover:bg-white/25 active:scale-95">
            {chart ? <List className="h-3.5 w-3.5" /> : <BarChart3 className="h-3.5 w-3.5" />}
            {chart ? "Lihat daftar" : "Lihat grafik"}
          </button>
        </div>
        <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
          <p className="text-[38px] font-extrabold leading-none tracking-tight">{n(data.total)}<span className="ml-1.5 text-sm font-medium text-white/75">join</span></p>
        </div>
        <p className="mt-1 text-[11px] text-white/70">Peserta dari program & event yang Anda promosikan, hingga pembayaran.</p>
        {chart ? <Charts data={data} /> : (
        <div className="mt-4 grid gap-2.5 lg:grid-cols-2">
          <Branch icon={Briefcase} title="Dari Program" rows={data.programs} total={progTotal} empty="Belum ada program yang diambil." />
          <Branch icon={CalendarDays} title="Dari Event" rows={data.events} total={evTotal} empty="Belum ada pembelian tiket lewat link Anda." event />
        </div>
        )}
        {analyticsButton && (
          <button type="button" onClick={() => window.dispatchEvent(new Event("open-analytics"))} className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-white text-[13px] font-semibold text-primary shadow-soft active:scale-[.98]">
            <BarChart3 className="h-4 w-4" /> Analitik Dashboard
          </button>
        )}
      </div>
    </section>
  );
}
