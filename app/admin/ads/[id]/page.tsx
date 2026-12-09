import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDate, fmtDateTime, metric, number, rupiah, toDateInput } from "@/lib/format";
import { campaignAllocation, getBalances } from "@/lib/services/wallet";
import { Alert, Badge, Card, CardBody, CardHeader, DescList, EmptyRow, Field, Input, PageHeader, StatCard, StatusBadge, THead, Table, Td, Th } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { allocateFunds, deleteReport, returnFunds, saveReport } from "../actions";
import { CampaignModal } from "../CampaignModal";
import { adMetrics, CAMPAIGN_STATUS_LABEL, PLATFORM_LABEL, sumReports } from "../metrics";

export const metadata = { title: "Detail Campaign" };

export default async function CampaignDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("ads");
  const { id } = await params;
  const c = await prisma.adCampaign.findUnique({
    where: { id: Number(id) || 0 },
    include: { affiliate: true, product: true, reports: { orderBy: { reportDate: "desc" } }, ledger: { orderBy: { createdAt: "desc" }, take: 50 } },
  });
  if (!c) notFound();

  const [alloc, balances, affiliates, products] = await Promise.all([
    campaignAllocation(prisma, c.id),
    getBalances(c.affiliateId),
    prisma.affiliate.findMany({ where: { status: "APPROVED" }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.product.findMany({ select: { id: true, code: true, name: true }, orderBy: { code: "asc" } }),
  ]);
  const bal = balances.get(c.productId);
  const totals = sumReports(c.reports);
  const m = adMetrics(totals);
  const canEdit = can(admin, "ads", "update");

  return (
    <>
      <PageHeader
        back={{ href: "/admin/ads", label: "Iklan & Laporan" }}
        title={c.name}
        subtitle={<span className="flex flex-wrap items-center gap-2">{PLATFORM_LABEL[c.platform]} · {c.product.code} · {c.affiliate.name} ({c.affiliate.code}) <StatusBadge status={c.status} label={CAMPAIGN_STATUS_LABEL[c.status]} /></span>}
        actions={
          <>
            {can(admin, "ads", "export") && <a href={`/api/export/campaign?id=${c.id}`} className="inline-flex h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Ekspor laporan</a>}
            {canEdit && (
              <CampaignModal
                affiliates={affiliates} products={products}
                initial={{ id: c.id, name: c.name, affiliateId: c.affiliateId, productId: c.productId, platform: c.platform, status: c.status, startDate: toDateInput(c.startDate), endDate: toDateInput(c.endDate), budget: c.budget }}
              />
            )}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="CPL" value={metric(m.cpl)} hint={`${number(totals.leads)} leads`} />
        <StatCard label="CPC" value={metric(m.cpc)} hint={`${number(totals.clicks)} klik`} tone="cyan" />
        <StatCard label="CPM" value={metric(m.cpm)} hint={`${number(totals.impressions)} impression`} tone="violet" />
        <StatCard label="ROAS" value={metric(m.roas, "x")} hint={`Revenue ${rupiah(totals.revenue)}`} tone="green" />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader title="Dana Saldo Iklan" subtitle={`Sumber saldo: ${c.product.code}`} />
          <CardBody className="space-y-4">
            <DescList items={[
              ["Anggaran rencana", rupiah(c.budget)],
              ["Saldo tersedia affiliate", rupiah(bal?.available ?? 0)],
              ["Dialokasikan", rupiah(alloc.allocated)],
              ["Terpakai (spend)", rupiah(alloc.spent)],
              ["Dikembalikan", rupiah(alloc.returned)],
              ["Sisa teralokasi", <b key="o">{rupiah(alloc.outstanding)}</b>],
            ]} />
            {canEdit && (
              <>
                <ActionForm action={allocateFunds} resetOnSuccess className="space-y-2 border-t border-slate-100 pt-4">
                  <input type="hidden" name="campaignId" value={c.id} />
                  <Field label="Alokasikan dana (Rp)" hint="Memindahkan saldo tersedia → dialokasikan."><Input type="number" min={1} name="amount" required /></Field>
                  <SubmitButton size="sm" className="w-full">Alokasikan dana</SubmitButton>
                </ActionForm>
                <ActionForm action={returnFunds} resetOnSuccess className="space-y-2 border-t border-slate-100 pt-4" confirm="Kembalikan sisa dana teralokasi ke saldo tersedia?">
                  <input type="hidden" name="campaignId" value={c.id} />
                  <Field label="Kembalikan sisa (Rp)" hint="Kosongkan untuk mengembalikan seluruh sisa."><Input type="number" min={1} name="amount" placeholder={String(alloc.outstanding)} /></Field>
                  <SubmitButton size="sm" variant="secondary" className="w-full" disabled={alloc.outstanding <= 0}>Kembalikan sisa</SubmitButton>
                </ActionForm>
              </>
            )}
          </CardBody>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Input Laporan Iklan" subtitle="Spend otomatis tercatat sebagai AD_SPEND dan mengurangi dana teralokasi." />
          <CardBody>
            {canEdit ? (
              <ActionForm action={saveReport} resetOnSuccess className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <input type="hidden" name="campaignId" value={c.id} />
                <Field label="Tanggal" required><Input type="date" name="reportDate" required defaultValue={toDateInput(new Date())} /></Field>
                <Field label="Impression"><Input type="number" min={0} name="impressions" defaultValue={0} /></Field>
                <Field label="Reach"><Input type="number" min={0} name="reach" defaultValue={0} /></Field>
                <Field label="Klik"><Input type="number" min={0} name="clicks" defaultValue={0} /></Field>
                <Field label="Spend (Rp)"><Input type="number" min={0} name="spend" defaultValue={0} /></Field>
                <Field label="Leads"><Input type="number" min={0} name="leads" defaultValue={0} /></Field>
                <Field label="Konversi"><Input type="number" min={0} name="conversions" defaultValue={0} /></Field>
                <Field label="Revenue atribusi (Rp)"><Input type="number" min={0} name="revenue" defaultValue={0} /></Field>
                <Field label="Catatan" className="col-span-2 md:col-span-3"><Input name="note" /></Field>
                <div className="flex items-end"><SubmitButton className="w-full">Simpan laporan</SubmitButton></div>
              </ActionForm>
            ) : (
              <Alert>Anda hanya memiliki akses lihat.</Alert>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="Riwayat Laporan" subtitle={`${c.reports.length} laporan`} />
        <Table className="mt-3">
          <THead>
            <tr><Th>Tanggal</Th><Th className="text-right">Impr.</Th><Th className="text-right">Reach</Th><Th className="text-right">Klik</Th><Th className="text-right">Spend</Th><Th className="text-right">Leads</Th><Th className="text-right">Konv.</Th><Th className="text-right">CPL</Th><Th className="text-right">CPC</Th><Th className="text-right">CPM</Th><Th className="text-right">ROAS</Th><Th></Th></tr>
          </THead>
          <tbody>
            {c.reports.length === 0 && <EmptyRow colSpan={12} text="Belum ada laporan." />}
            {c.reports.map((r) => {
              const rm = adMetrics(sumReports([r]));
              return (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap">{fmtDate(r.reportDate)}{r.note && <div className="text-xs text-slate-400">{r.note}</div>}</Td>
                  <Td className="text-right">{number(r.impressions)}</Td>
                  <Td className="text-right">{number(r.reach)}</Td>
                  <Td className="text-right">{number(r.clicks)}</Td>
                  <Td className="text-right">{rupiah(r.spend)}</Td>
                  <Td className="text-right">{number(r.leads)}</Td>
                  <Td className="text-right">{number(r.conversions)}</Td>
                  <Td className="text-right">{metric(rm.cpl)}</Td>
                  <Td className="text-right">{metric(rm.cpc)}</Td>
                  <Td className="text-right">{metric(rm.cpm)}</Td>
                  <Td className="text-right">{metric(rm.roas, "x")}</Td>
                  <Td className="text-right">
                    {can(admin, "ads", "delete") && r.spend === 0 && <ActionButton action={deleteReport} fields={{ id: r.id }} label="Hapus" variant="ghost" confirm="Hapus laporan ini?" />}
                  </Td>
                </tr>
              );
            })}
            {c.reports.length > 0 && (
              <tr className="bg-slate-50 font-semibold">
                <Td>Total</Td>
                <Td className="text-right">{number(totals.impressions)}</Td><Td className="text-right">{number(totals.reach)}</Td><Td className="text-right">{number(totals.clicks)}</Td>
                <Td className="text-right">{rupiah(totals.spend)}</Td><Td className="text-right">{number(totals.leads)}</Td><Td className="text-right">{number(totals.conversions)}</Td>
                <Td className="text-right">{metric(m.cpl)}</Td><Td className="text-right">{metric(m.cpc)}</Td><Td className="text-right">{metric(m.cpm)}</Td><Td className="text-right">{metric(m.roas, "x")}</Td><Td />
              </tr>
            )}
          </tbody>
        </Table>
        <p className="px-5 py-3 text-[11px] text-slate-400">Laporan yang memiliki spend tidak dapat dihapus karena sudah tercatat di ledger saldo iklan. Gunakan penyesuaian saldo untuk koreksi.</p>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Mutasi Saldo Campaign" />
        <Table className="mt-3">
          <THead><tr><Th>Waktu</Th><Th>Jenis</Th><Th className="text-right">Nominal</Th><Th>Keterangan</Th><Th>Oleh</Th></tr></THead>
          <tbody>
            {c.ledger.length === 0 && <EmptyRow colSpan={5} text="Belum ada mutasi." />}
            {c.ledger.map((l) => (
              <tr key={l.id}>
                <Td className="whitespace-nowrap text-xs">{fmtDateTime(l.createdAt)}</Td>
                <Td><Badge tone={l.type === "AD_SPEND" ? "amber" : l.type === "AD_BUDGET_RETURN" ? "green" : "blue"}>{l.type}</Badge></Td>
                <Td className="text-right">{rupiah(l.amount)}</Td>
                <Td className="text-xs">{l.note}</Td>
                <Td className="text-xs">{l.createdBy}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
