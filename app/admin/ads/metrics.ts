import { safeDiv } from "@/lib/utils";

export interface AdTotals {
  impressions: number; reach: number; clicks: number; spend: number; leads: number; conversions: number; revenue: number;
}

export const emptyTotals = (): AdTotals => ({ impressions: 0, reach: 0, clicks: 0, spend: 0, leads: 0, conversions: 0, revenue: 0 });

export function sumReports(rows: Partial<AdTotals>[]): AdTotals {
  const t = emptyTotals();
  for (const r of rows) for (const k of Object.keys(t) as (keyof AdTotals)[]) t[k] += Number(r[k] ?? 0);
  return t;
}

/** CPL, CPC, CPM, ROAS — null (ditampilkan N/A) bila pembagi nol. */
export function adMetrics(t: AdTotals) {
  const cpm = safeDiv(t.spend, t.impressions);
  return {
    cpl: safeDiv(t.spend, t.leads),
    cpc: safeDiv(t.spend, t.clicks),
    cpm: cpm === null ? null : cpm * 1000,
    roas: safeDiv(t.revenue, t.spend),
  };
}

export const PLATFORM_LABEL: Record<string, string> = { META: "Meta Ads", TIKTOK: "TikTok Ads", GOOGLE: "Google Ads", YOUTUBE: "YouTube Ads", OTHER: "Lainnya" };
export const CAMPAIGN_STATUS_LABEL: Record<string, string> = { DRAFT: "Draft", ACTIVE: "Aktif", PAUSED: "Dijeda", COMPLETED: "Selesai" };
