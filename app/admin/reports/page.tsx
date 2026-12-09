import { Download } from "lucide-react";
import { can, requirePage } from "@/lib/auth";
import { resolvePeriod } from "@/lib/period";
import { Alert, Card, CardHeader, EmptyRow, PageHeader, THead, Table, Td, Th, btnClass } from "@/components/ui";
import { Tabs, sp1, type SP } from "@/components/list";
import { PeriodFilter } from "@/components/PeriodFilter";
import { ReportChart } from "@/components/reports/ReportChart";
import { REPORTS } from "./data";
import { formatCell } from "./cell";

export const metadata = { title: "Laporan & Analitik" };

const MAX_ROWS = 300;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("report");
  const sp = await searchParams;
  const allowed = REPORTS.filter((r) => can(admin, r.module, "view"));
  if (allowed.length === 0) {
    return (<><PageHeader title="Laporan & Analitik" /><Alert tone="amber">Role Anda tidak memiliki akses ke modul sumber laporan mana pun.</Alert></>);
  }
  const active = allowed.find((r) => r.key === sp1(sp, "type")) ?? allowed[0];
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") });
  const result = await active.run(period);

  const keep = new URLSearchParams();
  for (const k of ["period", "from", "to"]) if (sp1(sp, k)) keep.set(k, sp1(sp, k));
  const href = (type: string) => { const u = new URLSearchParams(keep); u.set("type", type); return `/admin/reports?${u}`; };
  const exportQs = new URLSearchParams(keep);
  if (!exportQs.get("period")) exportQs.set("period", period.key);

  return (
    <>
      <PageHeader
        title="Laporan & Analitik"
        subtitle="Seluruh angka dihitung dari data transaksi & aktivitas aktual."
        actions={
          <>
            <PeriodFilter label={period.label} />
            {can(admin, "report", "export") && (
              <a href={`/api/export/${active.key}?${exportQs}`} className={btnClass("primary")}><Download className="h-4 w-4" /> Ekspor XLSX</a>
            )}
          </>
        }
      />

      <Card>
        <Tabs active={active.key} items={allowed.map((r) => ({ key: r.key, label: r.label, href: href(r.key) }))} />
        <div className="grid grid-cols-2 gap-3 p-5 lg:grid-cols-4">
          {result.summary.map((s) => (
            <div key={s.label} className="rounded-md border border-slate-100 bg-slate-50/60 p-4">
              <p className="text-xs font-medium text-slate-500">{s.label}</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{formatCell(s.value, s.kind ?? "text")}</p>
            </div>
          ))}
        </div>
      </Card>

      {result.chart && (
        <Card className="mt-5">
          <CardHeader title={result.chart.title} subtitle={period.label} />
          <div className="p-4"><ReportChart {...result.chart} /></div>
        </Card>
      )}

      <Card className="mt-5">
        <CardHeader title={`Laporan ${active.label}`} subtitle={`${result.rows.length.toLocaleString("id-ID")} baris${result.rows.length > MAX_ROWS ? ` · menampilkan ${MAX_ROWS} pertama, ekspor untuk data lengkap` : ""}`} />
        <Table className="mt-3">
          <THead><tr>{result.columns.map((c) => <Th key={c.key} className={c.kind && ["num", "rp", "pct", "x"].includes(c.kind) ? "text-right" : ""}>{c.header}</Th>)}</tr></THead>
          <tbody>
            {result.rows.length === 0 && <EmptyRow colSpan={result.columns.length} text="Tidak ada data pada periode ini." />}
            {result.rows.slice(0, MAX_ROWS).map((r, i) => (
              <tr key={i} className="hover:bg-slate-50/60">
                {result.columns.map((c) => (
                  <Td key={c.key} className={c.kind && ["num", "rp", "pct", "x"].includes(c.kind) ? "whitespace-nowrap text-right" : c.kind === "datetime" ? "whitespace-nowrap text-xs" : ""}>
                    {formatCell(r[c.key], c.kind)}
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
