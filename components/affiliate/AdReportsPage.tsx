import { redirect } from "next/navigation";
import { Eye, MousePointerClick, Users, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate, metric, number, rupiah } from "@/lib/format";
import { adMetrics, CAMPAIGN_STATUS_LABEL, PLATFORM_LABEL, sumReports } from "@/app/admin/ads/metrics";
import { Card, EmptyRow, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";




export default async function AffiliateAdReports() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/affiliate");

  const campaigns = await prisma.adCampaign.findMany({
    where: { affiliateId: aff.id },
    orderBy: { createdAt: "desc" },
    include: { product: { select: { code: true, name: true } }, reports: { orderBy: { reportDate: "desc" } } },
  });
  const all = sumReports(campaigns.flatMap((c) => c.reports));
  const m = adMetrics(all);
  const recent = campaigns
    .flatMap((c) => c.reports.map((r) => ({ ...r, campaign: c.name })))
    .sort((a, b) => b.reportDate.getTime() - a.reportDate.getTime())
    .slice(0, 15);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Laporan Iklan</h1>
        <p className="text-sm text-slate-500">Performa kampanye iklan Anda, dicatat oleh tim KAT SM.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Impression" value={number(all.impressions)} tone="blue" icon={<Eye className="h-5 w-5" />} />
        <StatCard label="Klik" value={number(all.clicks)} tone="cyan" icon={<MousePointerClick className="h-5 w-5" />} />
        <StatCard label="Leads" value={number(all.leads)} tone="green" icon={<Users className="h-5 w-5" />} />
        <StatCard label="Biaya iklan" value={rupiah(all.spend)} tone="amber" icon={<Wallet className="h-5 w-5" />} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="CPL" value={metric(m.cpl)} />
        <StatCard label="CPC" value={metric(m.cpc)} tone="cyan" />
        <StatCard label="CPM" value={metric(m.cpm)} tone="violet" />
        <StatCard label="ROAS" value={metric(m.roas, "x")} tone="green" />
      </div>

      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Kampanye</h2>
        <Table className="mt-3">
          <THead><tr><Th>Kampanye</Th><Th>Platform</Th><Th>Status</Th><Th className="text-right">Budget</Th><Th className="text-right">Biaya</Th><Th className="text-right">Klik</Th><Th className="text-right">Leads</Th><Th className="text-right">CPL</Th><Th className="text-right">ROAS</Th></tr></THead>
          <tbody>
            {campaigns.length === 0 && <EmptyRow colSpan={9} text="Belum ada kampanye iklan atas nama Anda." />}
            {campaigns.map((c) => {
              const t = sumReports(c.reports);
              const cm = adMetrics(t);
              return (
                <tr key={c.id}>
                  <Td><span className="block font-medium text-slate-900">{c.name}</span><span className="font-mono text-xs text-slate-400">{c.product.code} · {fmtDate(c.startDate)}</span></Td>
                  <Td className="text-xs">{PLATFORM_LABEL[c.platform]}</Td>
                  <Td><StatusBadge status={c.status} label={CAMPAIGN_STATUS_LABEL[c.status]} /></Td>
                  <Td className="text-right">{rupiah(c.budget)}</Td>
                  <Td className="text-right">{rupiah(t.spend)}</Td>
                  <Td className="text-right">{number(t.clicks)}</Td>
                  <Td className="text-right">{number(t.leads)}</Td>
                  <Td className="text-right">{metric(cm.cpl)}</Td>
                  <Td className="text-right">{metric(cm.roas, "x")}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>

      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Laporan harian terbaru</h2>
        <Table className="mt-3">
          <THead><tr><Th>Tanggal</Th><Th>Kampanye</Th><Th className="text-right">Impression</Th><Th className="text-right">Klik</Th><Th className="text-right">Biaya</Th><Th className="text-right">Leads</Th><Th className="text-right">Konversi</Th><Th>Catatan</Th></tr></THead>
          <tbody>
            {recent.length === 0 && <EmptyRow colSpan={8} text="Belum ada laporan harian." />}
            {recent.map((r) => (
              <tr key={r.id}>
                <Td className="whitespace-nowrap text-xs">{fmtDate(r.reportDate)}</Td>
                <Td className="text-xs">{r.campaign}</Td>
                <Td className="text-right">{number(r.impressions)}</Td>
                <Td className="text-right">{number(r.clicks)}</Td>
                <Td className="text-right">{rupiah(r.spend)}</Td>
                <Td className="text-right">{number(r.leads)}</Td>
                <Td className="text-right">{number(r.conversions)}</Td>
                <Td className="max-w-[200px] truncate text-xs text-slate-500">{r.note ?? "-"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
