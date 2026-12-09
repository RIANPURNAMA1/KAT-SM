const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("id-ID");

export const rupiah = (n: number | null | undefined) => idr.format(Number(n ?? 0));
export const number = (n: number | null | undefined) => num.format(Number(n ?? 0));
export const compact = (n: number) =>
  new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export function metric(v: number | null, kind: "rp" | "x" | "pct" = "rp") {
  if (v === null || !Number.isFinite(v)) return "N/A";
  if (kind === "rp") return rupiah(Math.round(v));
  if (kind === "x") return v.toFixed(2) + "x";
  return (v * 100).toFixed(1) + "%";
}

const TZ = "Asia/Jakarta";
export function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("id-ID", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" });
}
export function fmtDateTime(d: Date | string | null | undefined) {
  if (!d) return "-";
  return new Date(d).toLocaleString("id-ID", {
    timeZone: TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}
/** Nilai untuk <input type="datetime-local"> dalam WIB. */
export function toLocalInput(d: Date | string | null | undefined) {
  if (!d) return "";
  const dt = new Date(new Date(d).getTime() + 7 * 3600_000);
  return dt.toISOString().slice(0, 16);
}
export function toDateInput(d: Date | string | null | undefined) {
  return toLocalInput(d).slice(0, 10);
}
/** Parse input datetime-local (diasumsikan WIB). */
export function fromLocalInput(s: string): Date | null {
  if (!s) return null;
  const withTz = s.length <= 10 ? `${s}T00:00:00+07:00` : `${s}:00+07:00`;
  const d = new Date(withTz);
  return isNaN(d.getTime()) ? null : d;
}
