import { NextResponse, type NextRequest } from "next/server";
import { AuthError, can, requireAction } from "@/lib/auth";
import { resolvePeriod } from "@/lib/period";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { xlsxResponse, type ExportColumn } from "@/lib/export";
import { findReport, type Row } from "@/app/admin/reports/data";
import { adMetrics, sumReports } from "@/app/admin/ads/metrics";

export const dynamic = "force-dynamic";

/** Ekspor XLSX semua laporan (3.17) + laporan satu campaign iklan (ADS-010). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const sp = req.nextUrl.searchParams;
  try {
    if (type === "campaign") return await exportCampaign(Number(sp.get("id")));

    const def = findReport(type);
    if (!def) return NextResponse.json({ error: "Jenis laporan tidak dikenal." }, { status: 404 });
    const admin = await requireAction("report", "export");
    if (!can(admin, def.module, "view")) throw new AuthError("Anda tidak memiliki akses ke data laporan ini.");
    const period = resolvePeriod({ period: sp.get("period") ?? undefined, from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined });
    const result = await def.run(period);
    await audit(admin, "REPORT_EXPORTED", "report", def.key, null, { period: period.label, rows: result.rows.length });

    const columns: ExportColumn<Row>[] = result.columns.map((c) => ({
      header: c.header,
      width: c.kind === "datetime" ? 20 : undefined,
      value: (r) => {
        const v = r[c.key];
        if (v === null || v === undefined) return ["rp", "pct", "x"].includes(c.kind ?? "") ? "N/A" : "";
        if (c.kind === "pct" && typeof v === "number") return Math.round(v * 1000) / 10; // persen
        if (c.kind === "x" && typeof v === "number") return Math.round(v * 100) / 100;
        if (c.kind === "rp" && typeof v === "number") return Math.round(v);
        return v;
      },
    }));
    const stamp = new Date().toISOString().slice(0, 10);
    return await xlsxResponse(`laporan-${def.key}-${stamp}`, def.label, columns, result.rows);
  } catch (e) {
    const status = e instanceof AuthError ? 403 : 500;
    if (status === 500) console.error(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Gagal mengekspor." }, { status });
  }
}

async function exportCampaign(id: number) {
  const admin = await requireAction("ads", "export");
  const c = await prisma.adCampaign.findUnique({ where: { id: id || 0 }, include: { reports: { orderBy: { reportDate: "asc" } }, affiliate: true } });
  if (!c) return NextResponse.json({ error: "Campaign tidak ditemukan." }, { status: 404 });
  await audit(admin, "REPORT_EXPORTED", "ads", c.id, null, { campaign: c.name });
  type R = (typeof c.reports)[number];
  const m = (r: R) => adMetrics(sumReports([r]));
  const na = (v: number | null) => (v === null ? "N/A" : Math.round(v * 100) / 100);
  const cols: ExportColumn<R>[] = [
    { header: "Tanggal", value: (r) => r.reportDate.toISOString().slice(0, 10), width: 14 },
    { header: "Impression", value: (r) => r.impressions }, { header: "Reach", value: (r) => r.reach }, { header: "Klik", value: (r) => r.clicks },
    { header: "Spend", value: (r) => r.spend }, { header: "Leads", value: (r) => r.leads }, { header: "Konversi", value: (r) => r.conversions },
    { header: "Revenue", value: (r) => r.revenue }, { header: "CPL", value: (r) => na(m(r).cpl) }, { header: "CPC", value: (r) => na(m(r).cpc) },
    { header: "CPM", value: (r) => na(m(r).cpm) }, { header: "ROAS", value: (r) => na(m(r).roas) }, { header: "Catatan", value: (r) => r.note, width: 30 },
  ];
  return xlsxResponse(`campaign-${c.id}-${c.affiliate.code ?? ""}`, "Laporan Campaign", cols, c.reports);
}
