import { redirect } from "next/navigation";
import { Eye, MousePointerClick, Users, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate, metric, number, rupiah } from "@/lib/format";
import { adMetrics, CAMPAIGN_STATUS_LABEL, PLATFORM_LABEL, sumReports } from "@/app/admin/ads/metrics";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, EmptyRow, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";




export default async function AffiliateAdReports() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const tr = await getTranslations("tools");
  const locale = await getLocale();
  const platform = (p: string) => (tr.has(`ads.platform.${p}`) ? tr(`ads.platform.${p}`) : PLATFORM_LABEL[p]);
  const status = (s: string) => (tr.has(`ads.status.${s}`) ? tr(`ads.status.${s}`) : CAMPAIGN_STATUS_LABEL[s]);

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
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{tr("ads.title")}</h1>
        <p className="text-sm text-slate-500">{tr("ads.subtitle")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={tr("ads.impressions")} value={number(all.impressions, locale)} tone="blue" icon={<Eye className="h-5 w-5" />} />
        <StatCard label={tr("ads.clicks")} value={number(all.clicks, locale)} tone="cyan" icon={<MousePointerClick className="h-5 w-5" />} />
        <StatCard label={tr("ads.leads")} value={number(all.leads, locale)} tone="green" icon={<Users className="h-5 w-5" />} />
        <StatCard label={tr("ads.adSpend")} value={rupiah(all.spend)} tone="amber" icon={<Wallet className="h-5 w-5" />} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="CPL" value={metric(m.cpl)} />
        <StatCard label="CPC" value={metric(m.cpc)} tone="cyan" />
        <StatCard label="CPM" value={metric(m.cpm)} tone="violet" />
        <StatCard label="ROAS" value={metric(m.roas, "x")} tone="green" />
      </div>

      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{tr("ads.campaigns")}</h2>
        <Table className="mt-3">
          <THead><tr><Th>{tr("ads.colCampaign")}</Th><Th>{tr("ads.colPlatform")}</Th><Th>{tr("ads.colStatus")}</Th><Th className="text-right">{tr("ads.colBudget")}</Th><Th className="text-right">{tr("ads.colSpend")}</Th><Th className="text-right">{tr("ads.clicks")}</Th><Th className="text-right">{tr("ads.leads")}</Th><Th className="text-right">CPL</Th><Th className="text-right">ROAS</Th></tr></THead>
          <tbody>
            {campaigns.length === 0 && <EmptyRow colSpan={9} text={tr("ads.noCampaigns")} />}
            {campaigns.map((c) => {
              const t = sumReports(c.reports);
              const cm = adMetrics(t);
              return (
                <tr key={c.id}>
                  <Td><span className="block font-medium text-slate-900">{c.name}</span><span className="font-mono text-xs text-slate-400">{c.product.code} · {fmtDate(c.startDate, locale)}</span></Td>
                  <Td className="text-xs">{platform(c.platform)}</Td>
                  <Td><StatusBadge status={c.status} label={status(c.status)} /></Td>
                  <Td className="text-right">{rupiah(c.budget)}</Td>
                  <Td className="text-right">{rupiah(t.spend)}</Td>
                  <Td className="text-right">{number(t.clicks, locale)}</Td>
                  <Td className="text-right">{number(t.leads, locale)}</Td>
                  <Td className="text-right">{metric(cm.cpl)}</Td>
                  <Td className="text-right">{metric(cm.roas, "x")}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>

      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{tr("ads.dailyReports")}</h2>
        <Table className="mt-3">
          <THead><tr><Th>{tr("ads.colDate")}</Th><Th>{tr("ads.colCampaign")}</Th><Th className="text-right">{tr("ads.impressions")}</Th><Th className="text-right">{tr("ads.clicks")}</Th><Th className="text-right">{tr("ads.colSpend")}</Th><Th className="text-right">{tr("ads.leads")}</Th><Th className="text-right">{tr("ads.colConversions")}</Th><Th>{tr("ads.colNote")}</Th></tr></THead>
          <tbody>
            {recent.length === 0 && <EmptyRow colSpan={8} text={tr("ads.noReports")} />}
            {recent.map((r) => (
              <tr key={r.id}>
                <Td className="whitespace-nowrap text-xs">{fmtDate(r.reportDate, locale)}</Td>
                <Td className="text-xs">{r.campaign}</Td>
                <Td className="text-right">{number(r.impressions, locale)}</Td>
                <Td className="text-right">{number(r.clicks, locale)}</Td>
                <Td className="text-right">{rupiah(r.spend)}</Td>
                <Td className="text-right">{number(r.leads, locale)}</Td>
                <Td className="text-right">{number(r.conversions, locale)}</Td>
                <Td className="max-w-[200px] truncate text-xs text-slate-500">{r.note ?? "-"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
