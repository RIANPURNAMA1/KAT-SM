"use client";

import { useState } from "react";
import { BarChart3, Briefcase, CalendarDays, List, Users } from "lucide-react";
import type { JoinData, JoinRow } from "@/lib/services/join-program";

const n = (v: number) => new Intl.NumberFormat("id-ID").format(v);

function Branch({ icon: Icon, title, rows, total, empty, event }: { icon: typeof Users; title: string; rows: JoinRow[]; total: number; empty: string; event?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.join));
  return (
    <div className="relative pt-4 lg:pt-5">
      {/* Batang pangkal dari total ke cabang */}
      <span className="pointer-events-none absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-white/40 lg:h-5" />
      <span className="pointer-events-none absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
      <div className="rounded-3xl border border-white/25 bg-white/[.12] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,.35)] backdrop-blur-xl sm:p-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-primary shadow-sm"><Icon className="h-[18px] w-[18px]" strokeWidth={2} /></span>
          <p className="flex-1 text-[13.5px] font-bold tracking-tight">{title}</p>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-primary shadow-sm">{n(total)}</span>
        </div>
        {rows.length === 0 ? <p className="mt-3 rounded-2xl bg-white/10 px-3 py-2.5 text-[11.5px] text-white/75">{empty}</p> : (
          <ul className="relative ml-[17px] mt-1 pt-2">
            {rows.map((r, i) => {
              const last = i === rows.length - 1;
              return (
                <li key={r.id} className="relative pb-2.5 pl-7 last:pb-0">
                  {/* Garis tulang + siku melengkung ke tiap node */}
                  {!last && <span className="absolute left-0 top-0 h-full w-px bg-white/35" />}
                  <span className="absolute left-0 top-0 h-[22px] w-6 rounded-bl-2xl border-b border-l border-white/35" />
                  <span className="absolute left-[22px] top-[19px] h-[7px] w-[7px] rounded-full bg-white ring-[3px] ring-white/25" />
                  <div className="rounded-2xl bg-white/[.14] px-3 py-2.5 transition hover:bg-white/20">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold">
                        {r.code ? <span className="shrink-0 rounded-md bg-white px-1.5 py-px text-[10px] font-extrabold text-primary">{r.code}</span> : null}
                        <span className="truncate">{r.name}</span>
                      </p>
                      <b className="shrink-0 text-base font-extrabold leading-none">{n(r.join)}</b>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white" style={{ width: `${r.join > 0 ? Math.max(6, (r.join / max) * 100) : 0}%` }} /></div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10.5px] text-white/85">
                      {event ? (
                        <span className="rounded-full bg-white/15 px-2 py-0.5">{n(r.tickets ?? 0)} tiket terjual</span>
                      ) : (<>
                        <span className="rounded-full bg-white/15 px-2 py-0.5">{n(r.clicks ?? 0)} klik</span>
                        <span className="rounded-full bg-white/15 px-2 py-0.5">{n(r.leads ?? 0)} leads</span>
                      </>)}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Kartu "Data Join Program": total peserta yang join sampai bayar, bercabang per program & event. */
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** Satu langkah corong: bar putih/warna dengan nilai di dalam dan persentase konversi di kanan. */
function Step({ label, value, max, tone, conv }: { label: string; value: number; max: number; tone: string; conv?: string }) {
  return (
    <div className="flex items-center gap-2 text-[10.5px]">
      <span className="w-11 shrink-0 text-white/80">{label}</span>
      <div className="h-6 flex-1 overflow-hidden rounded-lg bg-white/10">
        <div className={`flex h-full items-center justify-end rounded-lg px-2 text-[11px] font-extrabold text-slate-900 shadow-sm ${tone}`} style={{ width: `${value > 0 ? Math.max(14, (value / max) * 100) : 0}%`, transition: "width .8s cubic-bezier(.22,1,.36,1)" }}>
          {value > 0 ? n(value) : null}
        </div>
      </div>
      <span className="w-10 shrink-0 text-right font-semibold text-white/85">{value === 0 ? <b className="text-xs text-white/60">0</b> : conv ?? ""}</span>
    </div>
  );
}

/** Donat porsi join: program vs event. */
function Donut({ a, b }: { a: number; b: number }) {
  const total = a + b;
  const r = 30, c = 2 * Math.PI * r;
  const pa = total ? (a / total) * c : 0;
  return (
    <svg viewBox="0 0 80 80" className="h-[84px] w-[84px] shrink-0 -rotate-90">
      <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="10" />
      {total > 0 && <circle cx="40" cy="40" r={r} fill="none" stroke="#FDE68A" strokeWidth="10" strokeDasharray={`${Math.max(pa - 2, 0)} ${c}`} strokeLinecap="round" />}
      {total > 0 && b > 0 && <circle cx="40" cy="40" r={r} fill="none" stroke="#fff" strokeWidth="10" strokeDasharray={`${Math.max(c - pa - 2, 0)} ${c}`} strokeDashoffset={-pa} strokeLinecap="round" />}
    </svg>
  );
}

/** Tampilan grafik: ringkasan + donat, corong per program (klik → leads → join), dan join vs tiket per event. */
function Charts({ data }: { data: JoinData }) {
  const progJoin = data.programs.reduce((x, r) => x + r.join, 0);
  const evJoin = data.events.reduce((x, r) => x + r.join, 0);
  const clicks = data.programs.reduce((x, r) => x + (r.clicks ?? 0), 0);
  const leads = data.programs.reduce((x, r) => x + (r.leads ?? 0), 0);
  const tickets = data.events.reduce((x, r) => x + (r.tickets ?? 0), 0);
  const eMax = Math.max(1, ...data.events.flatMap((r) => [r.join, r.tickets ?? 0]));
  const card = "rounded-3xl border border-white/25 bg-white/[.12] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,.35)] backdrop-blur-xl sm:p-4";
  const head = (Icon: typeof Users, title: string, sub: string) => (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-primary shadow-sm"><Icon className="h-[18px] w-[18px]" strokeWidth={2} /></span>
      <div className="min-w-0 flex-1 leading-tight"><p className="text-[13.5px] font-bold tracking-tight">{title}</p><p className="text-[10.5px] text-white/75">{sub}</p></div>
    </div>
  );
  return (
    <div className="mt-4 space-y-3">
      <div className={`${card} flex items-center gap-4`}>
        <div className="relative grid place-items-center">
          <Donut a={progJoin} b={evJoin} />
          <div className="absolute text-center leading-none"><b className="text-lg font-extrabold">{n(data.total)}</b><p className="mt-0.5 text-[9px] text-white/75">join</p></div>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-2 text-[11px]">
          {[
            { l: "Program", v: progJoin, d: "bg-amber-200" }, { l: "Event", v: evJoin, d: "bg-white" },
            { l: "Klik", v: clicks, d: "bg-sky-200" }, { l: "Leads", v: leads, d: "bg-emerald-200" },
          ].map((x) => (
            <div key={x.l} className="rounded-2xl bg-white/[.14] px-2.5 py-2">
              <p className="flex items-center gap-1.5 text-white/80"><span className={`h-2 w-2 rounded-full ${x.d}`} />{x.l}</p>
              <b className="text-base font-extrabold leading-tight">{n(x.v)}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className={card}>
          {head(Briefcase, "Corong Program", "Klik → Leads → Join")}
          {data.programs.length === 0 ? <p className="mt-3 rounded-2xl bg-white/10 px-3 py-2.5 text-[11.5px] text-white/75">Belum ada program yang diambil.</p> : (
            <div className="mt-3 space-y-3">
              {data.programs.map((r) => {
                const k = r.clicks ?? 0, l = r.leads ?? 0, m = Math.max(1, k, l, r.join);
                return (
                  <div key={r.id} className="space-y-1.5 rounded-2xl bg-white/[.12] p-2.5">
                    <p className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                      {r.code ? <span className="shrink-0 rounded-md bg-white px-1.5 py-px text-[10px] font-extrabold text-primary">{r.code}</span> : null}
                      <span className="truncate">{r.name}</span>
                    </p>
                    <Step label="Klik" value={k} max={m} tone="bg-sky-200" />
                    <Step label="Leads" value={l} max={m} tone="bg-amber-200" conv={`${pct(l, k)}%`} />
                    <Step label="Join" value={r.join} max={m} tone="bg-emerald-200" conv={`${pct(r.join, l)}%`} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className={card}>
          {head(CalendarDays, "Grafik Event", `${n(tickets)} tiket terjual`)}
          {data.events.length === 0 ? <p className="mt-3 rounded-2xl bg-white/10 px-3 py-2.5 text-[11.5px] text-white/75">Belum ada pembelian tiket lewat link Anda.</p> : (
            <div className="mt-3 space-y-3">
              {data.events.map((r) => (
                <div key={r.id} className="space-y-1.5 rounded-2xl bg-white/[.12] p-2.5">
                  <p className="truncate text-[12.5px] font-semibold">{r.name}</p>
                  <Step label="Join" value={r.join} max={eMax} tone="bg-emerald-200" />
                  <Step label="Tiket" value={r.tickets ?? 0} max={eMax} tone="bg-white" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function JoinProgramCard({ data, analyticsButton }: { data: JoinData; analyticsButton?: boolean }) {
  const [chart, setChart] = useState(false);
  const progTotal = data.programs.reduce((a, r) => a + r.join, 0);
  const evTotal = data.events.reduce((a, r) => a + r.join, 0);
  return (
    <section className="rv card-edge relative overflow-hidden rounded-[30px] bg-primary p-5 text-white shadow-[0_18px_40px_-16px_rgba(54,90,221,.7)] lg:rounded-md lg:p-5">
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
        <div className="relative mt-2 grid gap-x-3 lg:grid-cols-2">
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
