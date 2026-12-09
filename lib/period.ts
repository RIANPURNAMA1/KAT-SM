// Filter periode laporan (DASH-015): hari ini, 7 hari, bulan ini, bulan lalu, tahun ini, custom.
export type PeriodKey = "today" | "7d" | "month" | "last_month" | "year" | "custom" | "all";

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: "Hari ini",
  "7d": "7 hari terakhir",
  month: "Bulan ini",
  last_month: "Bulan sebelumnya",
  year: "Tahun ini",
  custom: "Custom",
  all: "Semua waktu",
};

const OFFSET = 7 * 3600_000; // WIB

function wibStartOfDay(d: Date) {
  const w = new Date(d.getTime() + OFFSET);
  w.setUTCHours(0, 0, 0, 0);
  return new Date(w.getTime() - OFFSET);
}

export interface Period {
  key: PeriodKey;
  from: Date;
  to: Date; // eksklusif
  label: string;
}

export function resolvePeriod(sp: { period?: string; from?: string; to?: string }, def: PeriodKey = "month"): Period {
  const key = (sp.period as PeriodKey) in PERIOD_LABELS ? (sp.period as PeriodKey) : def;
  const now = new Date();
  const today = wibStartOfDay(now);
  const w = new Date(today.getTime() + OFFSET);
  const y = w.getUTCFullYear();
  const m = w.getUTCMonth();
  const at = (yy: number, mm: number, dd = 1) => new Date(Date.UTC(yy, mm, dd) - OFFSET);
  let from: Date, to: Date;
  switch (key) {
    case "today": from = today; to = new Date(today.getTime() + 86400_000); break;
    case "7d": from = new Date(today.getTime() - 6 * 86400_000); to = new Date(today.getTime() + 86400_000); break;
    case "last_month": from = at(y, m - 1); to = at(y, m); break;
    case "year": from = at(y, 0); to = at(y + 1, 0); break;
    case "all": from = new Date(Date.UTC(2000, 0, 1)); to = new Date(today.getTime() + 86400_000); break;
    case "custom": {
      const f = sp.from ? new Date(`${sp.from}T00:00:00+07:00`) : today;
      const t = sp.to ? new Date(`${sp.to}T00:00:00+07:00`) : today;
      from = isNaN(f.getTime()) ? today : f;
      to = new Date((isNaN(t.getTime()) ? today : t).getTime() + 86400_000);
      break;
    }
    default: from = at(y, m); to = at(y, m + 1);
  }
  const fmt = (d: Date) => d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });
  const label = key === "all" ? "Semua waktu" : `${fmt(from)} - ${fmt(new Date(to.getTime() - 1))}`;
  return { key, from, to, label };
}

export const inPeriod = (p: Period) => ({ gte: p.from, lt: p.to });
