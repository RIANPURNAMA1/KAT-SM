import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Megaphone, MousePointerClick, Target, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDate, metric, number, rupiah } from "@/lib/format";
import { Card, EmptyRow, PageHeader, StatCard, StatusBadge, THead, Table, Td, Th } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, sp1, type SP } from "@/components/list";
import { CampaignModal } from "./CampaignModal";
import { adMetrics, CAMPAIGN_STATUS_LABEL, PLATFORM_LABEL, sumReports } from "./metrics";

export const metadata = { title: "Iklan & Laporan" };

export default async function AdsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("ads");
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const q = sp1(sp, "q");
  const where: Prisma.AdCampaignWhereInput = {
    ...(q ? { OR: [{ name: { contains: q } }, { affiliate: { name: { contains: q } } }, { affiliate: { code: { contains: q } } }] } : {}),
    ...(sp1(sp, "affiliateId") ? { affiliateId: Number(sp1(sp, "affiliateId")) } : {}),
    ...(sp1(sp, "productId") ? { productId: Number(sp1(sp, "productId")) } : {}),
    ...(sp1(sp, "platform") ? { platform: sp1(sp, "platform") as never } : {}),
    ...(sp1(sp, "status") ? { status: sp1(sp, "status") as never } : {}),
  };

  const [campaigns, total, affiliates, products, budgetAgg] = await Promise.all([
    prisma.adCampaign.findMany({ where, include: { affiliate: true, product: true }, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.adCampaign.count({ where }),
    prisma.affiliate.findMany({ where: { status: "APPROVED" }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.product.findMany({ select: { id: true, code: true, name: true }, orderBy: { code: "asc" } }),
    prisma.adCampaign.aggregate({ where, _sum: { budget: true } }),
  ]);
  const ids = campaigns.map((c) => c.id);
  const [perCampaign, allReports] = await Promise.all([
    prisma.adReport.groupBy({ by: ["campaignId"], where: { campaignId: { in: ids } }, _sum: { impressions: true, reach: true, clicks: true, spend: true, leads: true, conversions: true, revenue: true } }),
    prisma.adReport.aggregate({ where: { campaign: where }, _sum: { impressions: true, reach: true, clicks: true, spend: true, leads: true, conversions: true, revenue: true } }),
  ]);
  const totals = sumReports([allReports._sum as Record<string, number>]);
  const m = adMetrics(totals);
  const byId = new Map(perCampaign.map((r) => [r.campaignId, sumReports([r._sum as Record<string, number>])]));

  return (
    <>
      <PageHeader
        title="Iklan & Laporan"
        subtitle="Campaign iklan affiliate, alokasi saldo iklan, dan performa (input manual)."
        actions={
          <>
            {can(admin, "ads", "export") && <a href={`/api/export/advertising?period=all`} className="inline-flex h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Ekspor</a>}
            {can(admin, "ads", "create") && <CampaignModal affiliates={affiliates} products={products} />}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total anggaran" value={rupiah(budgetAgg._sum.budget)} hint={`${total} campaign`} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Total spend" value={rupiah(totals.spend)} hint={`CPM ${metric(m.cpm)}`} icon={<Megaphone className="h-5 w-5" />} tone="cyan" />
        <StatCard label="Klik / Leads" value={`${number(totals.clicks)} / ${number(totals.leads)}`} hint={`CPC ${metric(m.cpc)} · CPL ${metric(m.cpl)}`} icon={<MousePointerClick className="h-5 w-5" />} tone="violet" />
        <StatCard label="ROAS" value={metric(m.roas, "x")} hint={`Revenue ${rupiah(totals.revenue)}`} icon={<Target className="h-5 w-5" />} tone="green" />
      </div>

      <Card>
        <FilterBar sp={sp} placeholder="Cari campaign / affiliate...">
          <FilterSelect name="affiliateId" sp={sp} all="Semua affiliate" options={affiliates.map((a) => [String(a.id), `${a.code} — ${a.name}`])} />
          <FilterSelect name="productId" sp={sp} all="Semua produk" options={products.map((p) => [String(p.id), p.code])} />
          <FilterSelect name="platform" sp={sp} all="Semua platform" options={Object.entries(PLATFORM_LABEL)} />
          <FilterSelect name="status" sp={sp} all="Semua status" options={Object.entries(CAMPAIGN_STATUS_LABEL)} />
        </FilterBar>
        <Table>
          <THead>
            <tr><Th>Campaign</Th><Th>Affiliate</Th><Th>Platform</Th><Th>Periode</Th><Th className="text-right">Anggaran</Th><Th className="text-right">Spend</Th><Th className="text-right">Leads</Th><Th className="text-right">CPL</Th><Th className="text-right">ROAS</Th><Th>Status</Th></tr>
          </THead>
          <tbody>
            {campaigns.length === 0 && <EmptyRow colSpan={10} text="Belum ada campaign." />}
            {campaigns.map((c) => {
              const t = byId.get(c.id) ?? sumReports([]);
              const cm = adMetrics(t);
              return (
                <tr key={c.id} className="hover:bg-slate-50/60">
                  <Td><Link href={`/admin/ads/${c.id}`} className="font-semibold text-slate-900 hover:text-brand-600">{c.name}</Link><div className="text-xs text-slate-400">{c.product.code}</div></Td>
                  <Td>{c.affiliate.name}<div className="text-xs text-slate-400">{c.affiliate.code}</div></Td>
                  <Td>{PLATFORM_LABEL[c.platform]}</Td>
                  <Td className="whitespace-nowrap text-xs">{fmtDate(c.startDate)} – {c.endDate ? fmtDate(c.endDate) : "…"}</Td>
                  <Td className="text-right">{rupiah(c.budget)}</Td>
                  <Td className="text-right">{rupiah(t.spend)}</Td>
                  <Td className="text-right">{number(t.leads)}</Td>
                  <Td className="text-right">{metric(cm.cpl)}</Td>
                  <Td className="text-right">{metric(cm.roas, "x")}</Td>
                  <Td><StatusBadge status={c.status} label={CAMPAIGN_STATUS_LABEL[c.status]} /></Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/ads" />
      </Card>
    </>
  );
}
