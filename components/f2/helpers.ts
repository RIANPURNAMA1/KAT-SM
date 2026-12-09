import type { SP } from "@/components/list";

/** Serialisasi searchParams (tanpa page) — untuk tautan ekspor. */
export function toQuery(sp: SP, omit: string[] = ["page"]) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (omit.includes(k)) continue;
    const val = Array.isArray(v) ? v[0] : v;
    if (val) u.set(k, val);
  }
  const s = u.toString();
  return s ? `?${s}` : "";
}

export function spFromUrl(url: string): SP {
  const out: SP = {};
  new URL(url).searchParams.forEach((v, k) => { out[k] = v; });
  return out;
}

export const pct = (a: number, b: number) => (b === 0 ? "N/A" : `${((a / b) * 100).toFixed(1)}%`);

export const LEDGER_LABEL: Record<string, string> = {
  COMMISSION_CREDIT: "Kredit Komisi",
  AD_BUDGET_ALLOCATION: "Alokasi Iklan",
  AD_SPEND: "Belanja Iklan",
  AD_BUDGET_RETURN: "Pengembalian Alokasi",
  COMMISSION_REVERSAL: "Pembalikan Komisi",
  MANUAL_ADJUSTMENT: "Penyesuaian Manual",
};

export const ORDER_TYPE_LABEL: Record<string, string> = {
  PRODUCT: "Pendaftaran Program",
  TICKET_QUOTA: "Kuota Tiket Affiliate",
  TICKET: "Tiket",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "Menunggu",
  PENDING_VERIFICATION: "Menunggu Verifikasi",
  PAID: "Lunas",
  REJECTED: "Ditolak",
  FAILED: "Gagal",
  REFUNDED: "Refund",
};

export const SOURCE_LABEL: Record<string, string> = {
  LANDING_PAGE: "Landing Page",
  BDK_WEBHOOK: "Sistem BDK",
  MANUAL: "Input Manual",
  EVENT: "Event",
  API: "API",
};
