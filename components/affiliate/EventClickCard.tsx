import { Lock, Monitor, MousePointerClick, Smartphone, Tablet, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui";
import { fmtDateTime, number } from "@/lib/format";

type Stats = {
  total: number;
  unique: number;
  today: number;
  last7: { date: string; label: string; n: number }[];
  sources: { source: string | null; n: number }[];
  devices: { mobile: number; desktop: number; tablet: number };
  lastAt: string | null;
};

/**
 * Kartu "Data klik link" di detail event member: berapa kali link promosi event diklik,
 * tren 7 hari, asal platform (sesuai link promosi), perangkat, dan konversi klik → peserta.
 */
export function EventClickCard({ stats, participants, labels, locked }: { stats: Stats; participants: number; labels: Record<string, string>; locked?: boolean }) {
  const max = Math.max(1, ...stats.last7.map((d) => d.n));
  const konversi = stats.unique > 0 ? Math.min(100, Math.round((participants / stats.unique) * 1000) / 10) : 0;
  const totalDev = stats.devices.mobile + stats.devices.desktop + stats.devices.tablet;
  const label = (s: string | null) => (s ? labels[s] ?? s : "Link utama");
  const kosong = stats.total === 0;

  const mini = (judul: string, nilai: string, sub?: string, tone = "text-ink") => (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5">
      <p className="text-[11px] text-ink-500">{judul}</p>
      <p className={`mt-0.5 text-lg font-bold leading-tight tracking-tight ${tone}`}>{nilai}</p>
      {sub && <p className="mt-0.5 truncate text-[10.5px] text-ink-500">{sub}</p>}
    </div>
  );

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-50 text-primary"><MousePointerClick className="h-5 w-5" strokeWidth={1.9} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-slate-900">Data klik link</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Berapa kali link promosi event Anda dibuka. Klik ulang dari orang yang sama dalam 30 menit dan bot tidak dihitung.
          </p>
        </div>
      </div>

      {locked && kosong ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-dashed border-amber-200 bg-amber-50/60 p-3.5 text-xs text-amber-800">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Data klik mulai tercatat setelah link promosi Anda terbuka (pembelian tiket dikonfirmasi admin) dan dibagikan.</p>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {mini("Total klik", number(stats.total), stats.lastAt ? `Terakhir ${fmtDateTime(stats.lastAt)}` : "Belum ada klik", "text-primary")}
            {mini("Pengunjung unik", number(stats.unique), "Orang berbeda")}
            {mini("Klik hari ini", number(stats.today), "Sejak 00.00 WIB", stats.today > 0 ? "text-emerald-600" : "text-ink")}
            {mini("Konversi", `${konversi.toLocaleString("id-ID")}%`, `${number(participants)} peserta / ${number(stats.unique)} unik`)}
          </div>

          {kosong ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
              <TrendingUp className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-ink">Belum ada klik</p>
              <p className="mt-0.5 text-xs text-ink-500">Bagikan link promosi di atas ke WhatsApp, Instagram, atau Facebook. Setiap klik akan muncul di sini.</p>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              {/* Tren 7 hari */}
              <div>
                <p className="text-xs font-semibold text-ink-700">Klik 7 hari terakhir</p>
                <div className="mt-2 flex h-32 items-end gap-1.5 rounded-xl bg-slate-50 px-3 pb-2 pt-3" role="img" aria-label={`Klik 7 hari terakhir: ${stats.last7.map((d) => `${d.label} ${d.n}`).join(", ")}`}>
                  {stats.last7.map((d, i) => {
                    const hariIni = i === stats.last7.length - 1;
                    return (
                      <div key={d.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                        <span className={`text-[10px] font-semibold tabular-nums ${d.n ? "text-ink-700" : "text-transparent"}`}>{d.n}</span>
                        <div className={`w-full max-w-[28px] rounded-t-md ${hariIni ? "bg-primary" : "bg-primary/35"}`} style={{ height: `${d.n ? Math.max(6, (d.n / max) * 100) : 2}%` }} />
                        <span className={`text-[10px] ${hariIni ? "font-bold text-primary" : "text-ink-500"}`}>{hariIni ? "Hari ini" : d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Per platform + perangkat */}
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-ink-700">Asal klik per link</p>
                  <ul className="mt-2 space-y-2">
                    {stats.sources.slice(0, 6).map((s) => {
                      const pct = Math.round((s.n / stats.total) * 100);
                      return (
                        <li key={s.source ?? "_utama"}>
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="truncate font-medium text-ink">{label(s.source)}</span>
                            <span className="shrink-0 tabular-nums text-ink-500"><b className="text-ink">{number(s.n)}</b> · {pct}%</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                {totalDev > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-ink-700">Perangkat</p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      {([["mobile", Smartphone, "HP"], ["desktop", Monitor, "Komputer"], ["tablet", Tablet, "Tablet"]] as const).map(([k, Icon, nama]) =>
                        stats.devices[k] > 0 ? (
                          <span key={k} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-ink-700">
                            <Icon className="h-3.5 w-3.5" /> {nama} <b className="text-ink">{Math.round((stats.devices[k] / totalDev) * 100)}%</b>
                          </span>
                        ) : null,
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
