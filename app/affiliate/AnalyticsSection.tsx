import Link from "next/link";
import { ArrowUpRight, CalendarDays, Film, Image as ImageIcon, Link2, Megaphone, Send, Ticket, TrendingUp } from "lucide-react";
import { metric, number, rupiah } from "@/lib/format";
import { affiliateAnalytics } from "@/lib/services/affiliate-analytics";
import { FOLLOW_UP_LABEL } from "@/lib/services/lead";
import { Card, EmptyRow, IconButton, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { StripedDonut } from "@/components/dashboard/charts";
import { AdSpendChart, TrafficTrendChart } from "@/components/affiliate/AnalyticsCharts";
import { CAMPAIGN_STATUS_LABEL } from "@/app/admin/ads/metrics";

const pctText = (v: number | null) => (v === null ? "N/A" : `${v.toFixed(1)}%`);

function SectionTitle({ title, hint, href, cta }: { title: string; hint: string; href?: string; cta?: string }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div>
        <h3 className="text-[17px] font-medium tracking-tight text-ink">{title}</h3>
        <p className="text-xs text-ink-500">{hint}</p>
      </div>
      {href && <IconButton href={href} title={cta ?? "Lihat detail"}><ArrowUpRight className="h-4 w-4" /></IconButton>}
    </div>
  );
}

/** Bar horizontal sederhana (tanpa JS) untuk peringkat. */
function BarList({ rows, empty }: { rows: { name: string; value: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="py-6 text-center text-xs text-slate-400">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex justify-between text-xs"><span className="truncate text-slate-700">{r.name}</span><b className="text-slate-900">{number(r.value)}</b></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export async function AnalyticsSection({ affiliateId }: { affiliateId: number }) {
  const a = await affiliateAnalytics(affiliateId);
  const f = a.funnel;
  const steps = [
    { label: "Klik link", value: f.clicks, rate: null as string | null },
    { label: "Leads", value: f.leads, rate: pctText(f.clickToLead) },
    { label: "Transaksi lunas", value: f.paid, rate: pctText(f.leadToPaid) },
  ];
  const top = Math.max(1, f.clicks);
  const fu = (s: string[]) => a.followUp.filter((x) => s.includes(x.status)).reduce((n, x) => n + x.value, 0);
  const donut = [
    { label: "Konversi", value: fu(["CONVERTED"]), color: "#365ADD" },
    { label: "Dalam proses", value: fu(["CONTACTED", "INTERESTED", "FOLLOW_UP"]), color: "#FB923C" },
    { label: "Baru", value: fu(["NEW"]), color: "#C9D2E0" },
    { label: "Tidak tertarik", value: fu(["NOT_INTERESTED"]), color: "#94A3B8" },
  ];

  return (
    <div className="space-y-4">

      {/* Ringkasan 30 hari + funnel */}
      <div className="grid gap-4 lg:grid-cols-3 xl:grid-cols-[minmax(240px,1fr)_minmax(0,2.2fr)_minmax(240px,1fr)]">
        <Card className="p-4">
          <SectionTitle title="Ringkasan Leads" hint="Status follow-up semua leads" href="/affiliate/program" />
          <div className="mt-3"><StripedDonut segments={donut} /></div>
          <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
            {donut.map((d) => (
              <span key={d.label} className="flex items-center gap-1.5 text-xs text-ink-700"><i className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />{d.label}: <b className="font-semibold text-ink">{d.value}</b></span>
            ))}
          </div>
        </Card>
        <Card className="p-4">
          <SectionTitle title="Tren 30 hari terakhir" hint={`${number(a.last30.clicks)} klik · ${number(a.last30.leads)} leads · ${number(a.last30.paid)} transaksi lunas`} />
          <div className="mt-3">
            <TrafficTrendChart data={a.trend} />
            <div className="mt-1 flex justify-center gap-4 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#365ADD]" />Klik</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#22B8E0]" />Leads</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#10B981]" />Lunas</span>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <SectionTitle title="Funnel konversi" hint="Seluruh waktu" />
          <ul className="mt-4 space-y-3">
            {steps.map((s) => (
              <li key={s.label}>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-slate-600">{s.label}</span>
                  <span><b className="text-sm text-slate-900">{number(s.value)}</b>{s.rate && <span className="ml-1.5 text-slate-400">({s.rate})</span>}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(s.value > 0 ? 3 : 0, (s.value / top) * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
            <div><dt className="text-slate-400">Klik → Lunas</dt><dd className="font-semibold text-slate-900">{pctText(f.clickToPaid)}</dd></div>
            <div><dt className="text-slate-400">Omzet dibawa</dt><dd className="font-semibold text-slate-900">{rupiah(f.revenue)}</dd></div>
          </dl>
        </Card>
      </div>

      {/* Program */}
      <Card className="p-4">
        <SectionTitle title="Program & Event" hint="Performa tiap program dan event yang Anda promosikan." href="/affiliate/program" cta="Kelola program" />
        {/* Mobile: kartu per program */}
        <ul className="mt-3 space-y-2 md:hidden">
          {a.programs.length === 0 && <li className="rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-ink-500">Belum ada program yang diambil.</li>}
          {a.programs.map((p) => (
            <li key={p.id} className="rounded-md border border-slate-200/80 bg-white/70 p-3">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/affiliate/program/${encodeURIComponent(p.code)}`} className="min-w-0 text-[13px] font-semibold text-ink">{p.name} <span className="font-mono text-[11px] font-normal text-ink-500">{p.code}</span></Link>
                <span className="shrink-0 text-[13px] font-bold text-ink">{rupiah(p.commission)}</span>
              </div>
              <dl className="mt-2 grid grid-cols-4 gap-1 text-center">
                {([["Klik", number(p.clicks)], ["Leads", number(p.leads)], ["Lunas", number(p.paid)], ["Konv.", pctText(p.conversion)]] as const).map(([k, v]) => (
                  <div key={k} className="rounded-md bg-slate-50 py-1.5"><dt className="text-[10px] text-ink-500">{k}</dt><dd className="text-xs font-semibold text-ink">{v}</dd></div>
                ))}
              </dl>
            </li>
          ))}
          {a.eventPerf.map((e) => (
            <li key={`e${e.id}`} className="rounded-md border border-slate-200/80 bg-white/70 p-3">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/affiliate/events/${e.id}`} className="min-w-0 text-[13px] font-semibold text-ink">{e.name} <span className="rounded bg-violet-50 px-1 py-px text-[10px] font-semibold text-violet-700">EVENT</span></Link>
                <span className="shrink-0 text-[13px] font-bold text-ink">{rupiah(e.commission)}</span>
              </div>
              <dl className="mt-2 grid grid-cols-4 gap-1 text-center">
                {([["Klik", "-"], ["Pembeli", number(e.leads)], ["Lunas", number(e.paid)], ["Konv.", pctText(e.conversion)]] as const).map(([k, v]) => (
                  <div key={k} className="rounded-md bg-slate-50 py-1.5"><dt className="text-[10px] text-ink-500">{k}</dt><dd className="text-xs font-semibold text-ink">{v}</dd></div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
        <Table className="mt-3 hidden md:block">
          <THead><tr><Th>Program</Th><Th className="text-right">Klik</Th><Th className="text-right">Leads</Th><Th className="text-right">Lunas</Th><Th className="text-right">Konversi</Th><Th className="text-right">Komisi</Th></tr></THead>
          <tbody>
            {a.programs.length === 0 && a.eventPerf.length === 0 && <EmptyRow colSpan={6} text="Belum ada program yang diambil." />}
            {a.programs.map((p) => (
              <tr key={p.id}>
                <Td><Link href={`/affiliate/program/${encodeURIComponent(p.code)}`} className="font-medium text-slate-900 hover:text-brand-600">{p.name}</Link> <span className="font-mono text-xs text-slate-400">{p.code}</span></Td>
                <Td className="text-right">{number(p.clicks)}</Td>
                <Td className="text-right">{number(p.leads)}</Td>
                <Td className="text-right">{number(p.paid)}</Td>
                <Td className="text-right">{pctText(p.conversion)}</Td>
                <Td className="text-right font-medium">{rupiah(p.commission)}</Td>
              </tr>
            ))}
            {a.eventPerf.map((e) => (
              <tr key={`e${e.id}`}>
                <Td><Link href={`/affiliate/events/${e.id}`} className="font-medium text-slate-900 hover:text-brand-600">{e.name}</Link> <span className="rounded bg-violet-50 px-1.5 py-px text-[10px] font-semibold text-violet-700">EVENT</span></Td>
                <Td className="text-right text-slate-400">-</Td>
                <Td className="text-right">{number(e.leads)}</Td>
                <Td className="text-right">{number(e.paid)}</Td>
                <Td className="text-right">{pctText(e.conversion)}</Td>
                <Td className="text-right font-medium">{rupiah(e.commission)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {/* Sumber trafik, perangkat, status leads */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="p-4"><SectionTitle title="Sumber trafik" hint="Klik per sumber (utm_source)" /><div className="mt-4"><BarList rows={a.sources} empty="Belum ada klik." /></div></Card>
        <Card className="p-4"><SectionTitle title="Perangkat" hint="Klik per jenis perangkat" /><div className="mt-4"><BarList rows={a.devices} empty="Belum ada klik." /></div></Card>
        <Card className="p-4"><SectionTitle title="Status follow-up leads" hint="Posisi seluruh leads Anda" />
          <div className="mt-4"><BarList rows={a.followUp.map((x) => ({ name: FOLLOW_UP_LABEL[x.status as keyof typeof FOLLOW_UP_LABEL] ?? x.status, value: x.value }))} empty="Belum ada leads." /></div>
        </Card>
      </div>

      {/* Laporan iklan */}
      <section className="space-y-3">
        <SectionTitle title="Laporan Iklan" hint={`${a.ad.campaignCount} kampanye · ${a.ad.activeCount} aktif · total budget ${rupiah(a.ad.budget)}`} href="/affiliate/laporan-iklan" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard label="Biaya iklan" value={rupiah(a.ad.totals.spend)} tone="amber" />
          <StatCard label="Impression" value={number(a.ad.totals.impressions)} tone="blue" />
          <StatCard label="CPL" value={metric(a.ad.metrics.cpl)} tone="cyan" />
          <StatCard label="CPC" value={metric(a.ad.metrics.cpc)} tone="violet" />
          <StatCard label="ROAS" value={metric(a.ad.metrics.roas, "x")} tone="green" />
        </div>
        <div className="grid gap-4 lg:grid-cols-5">
          <Card className="p-4 lg:col-span-3">
            <p className="text-xs font-medium text-slate-500">Biaya &amp; leads iklan harian (30 hari)</p>
            <div className="mt-2"><AdSpendChart data={a.ad.daily} /></div>
          </Card>
          <Card className="p-4 lg:col-span-2">
            <p className="text-xs font-medium text-slate-500">Kampanye teratas (berdasarkan leads)</p>
            <ul className="mt-2 space-y-2 md:hidden">
              {a.ad.top.length === 0 && <li className="rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-ink-500">Belum ada kampanye.</li>}
              {a.ad.top.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 rounded-md border border-slate-200/80 bg-white/70 p-3">
                  <div className="min-w-0"><p className="truncate text-[13px] font-semibold text-ink">{c.name}</p><StatusBadge status={c.status} label={CAMPAIGN_STATUS_LABEL[c.status]} /></div>
                  <div className="shrink-0 text-right"><p className="text-[13px] font-bold text-ink">{number(c.leads)} leads</p><p className="text-[11px] text-ink-500">CPL {metric(c.cpl)}</p></div>
                </li>
              ))}
            </ul>
            <Table className="mt-2 hidden md:block">
              <THead><tr><Th>Kampanye</Th><Th className="text-right">Leads</Th><Th className="text-right">CPL</Th></tr></THead>
              <tbody>
                {a.ad.top.length === 0 && <EmptyRow colSpan={3} text="Belum ada kampanye." />}
                {a.ad.top.map((c) => (
                  <tr key={c.id}>
                    <Td><span className="block truncate font-medium text-slate-900">{c.name}</span><StatusBadge status={c.status} label={CAMPAIGN_STATUS_LABEL[c.status]} /></Td>
                    <Td className="text-right">{number(c.leads)}</Td>
                    <Td className="text-right">{metric(c.cpl)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>
      </section>

    </div>
  );
}
