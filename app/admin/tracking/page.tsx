import Link from "next/link";
import { Contact, Fingerprint, MousePointerClick, ShieldCheck, TrendingUp } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { fmtDateTime, number } from "@/lib/format";
import { inPeriod, resolvePeriod } from "@/lib/period";
import { Card, CardHeader, EmptyRow, PageHeader, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { PeriodFilter } from "@/components/PeriodFilter";
import { FilterSelect, sp1, type SP } from "@/components/list";
import { FunnelSection } from "@/components/admin/FunnelSection";
import { adminFunnel } from "@/lib/services/funnel";

export const metadata = { title: "Referral Tracking" };

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "N/A");

export default async function TrackingPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("tracking");
  const sp = await searchParams;
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") }, "month");
  const range = inPeriod(period);
  const productId = Number(sp1(sp, "product")) || undefined;
  const vWhere = { createdAt: range, ...(productId ? { productId } : {}) };
  const lWhere = { createdAt: range, affiliateId: { not: null }, ...(productId ? { productId } : {}) };

  const [products, total, valid, uniqueRows, leadsCount, byPair, validPair, leadPair, paidPair, bySource, byDevice, recent] = await Promise.all([
    prisma.product.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true } }),
    prisma.referralVisit.count({ where: vWhere }),
    prisma.referralVisit.count({ where: { ...vWhere, isCounted: true } }),
    prisma.referralVisit.groupBy({ by: ["visitorId"], where: vWhere }),
    prisma.lead.count({ where: lWhere }),
    prisma.referralVisit.groupBy({ by: ["affiliateId", "productId"], where: vWhere, _count: true }),
    prisma.referralVisit.groupBy({ by: ["affiliateId", "productId"], where: { ...vWhere, isCounted: true }, _count: true }),
    prisma.lead.groupBy({ by: ["affiliateId", "productId"], where: lWhere, _count: true }),
    prisma.order.groupBy({ by: ["affiliateId", "productId"], where: { type: "PRODUCT", status: "PAID", affiliateId: { not: null }, lead: { createdAt: range }, ...(productId ? { productId } : {}) }, _count: true }),
    prisma.referralVisit.groupBy({ by: ["utmSource"], where: { ...vWhere, isCounted: true }, _count: true, orderBy: { _count: { utmSource: "desc" } } }),
    prisma.referralVisit.groupBy({ by: ["deviceCategory"], where: { ...vWhere, isCounted: true }, _count: true }),
    prisma.referralVisit.findMany({ where: vWhere, orderBy: { createdAt: "desc" }, take: 20, include: { affiliate: { select: { id: true, name: true, code: true } }, product: { select: { code: true } } } }),
  ]);

  const affIds = [...new Set(byPair.map((r) => r.affiliateId))];
  const affs = await prisma.affiliate.findMany({ where: { id: { in: affIds } }, select: { id: true, name: true, code: true } });
  const affMap = new Map(affs.map((a) => [a.id, a]));
  const prodMap = new Map(products.map((p) => [p.id, p.code]));
  const key = (a: number | null, p: number | null) => `${a}:${p}`;
  const vMap = new Map(validPair.map((r) => [key(r.affiliateId, r.productId), r._count]));
  const lMap = new Map(leadPair.map((r) => [key(r.affiliateId, r.productId), r._count]));
  const pMap = new Map(paidPair.map((r) => [key(r.affiliateId, r.productId), r._count]));
  const pairs = byPair
    .map((r) => {
      const k = key(r.affiliateId, r.productId);
      return { ...r, valid: vMap.get(k) ?? 0, leads: lMap.get(k) ?? 0, paid: pMap.get(k) ?? 0 };
    })
    .sort((a, b) => b.valid - a.valid);
  // Funnel link BDK (klik → lihat LP → klik Daftar → buka form → mulai isi → kirim → bayar): tampil bila filter produk kosong / BDK.
  const showFunnel = !productId || prodMap.get(productId) === "BDK";
  const funnel = showFunnel ? await adminFunnel(period.from, new Date(period.to.getTime() - 1)).catch((e) => { console.error("[admin funnel]", e); return null; }) : null;
  const lewat90 = period.from.getTime() < Date.now() - 90 * 86400_000;
  const sourceTotal = bySource.reduce((s, r) => s + r._count, 0);
  const deviceTotal = byDevice.reduce((s, r) => s + r._count, 0);

  return (
    <>
      <PageHeader
        title="Referral Tracking"
        subtitle="Kunjungan referral link, atribusi first eligible member touch, dan konversi ke leads."
        actions={
          <>
            <form method="get" className="flex items-center gap-2">
              {["period", "from", "to"].map((k) => sp1(sp, k) && <input key={k} type="hidden" name={k} value={sp1(sp, k)} />)}
              <FilterSelect name="product" sp={sp} all="Semua produk" options={products.map((p) => [String(p.id), p.code])} />
              <button className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">Terapkan</button>
            </form>
            <PeriodFilter label={period.label} />
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Total Klik" value={number(total)} icon={<MousePointerClick className="h-5 w-5" />} />
        <StatCard label="Klik Valid" value={number(valid)} hint={`${number(total - valid)} ganda/tidak wajar`} icon={<ShieldCheck className="h-5 w-5" />} tone="green" />
        <StatCard label="Unique Visitor" value={number(uniqueRows.length)} icon={<Fingerprint className="h-5 w-5" />} tone="cyan" />
        <StatCard label="Leads Referral" value={number(leadsCount)} icon={<Contact className="h-5 w-5" />} tone="violet" />
        <StatCard label="Konversi Klik → Leads" value={pct(leadsCount, valid)} icon={<TrendingUp className="h-5 w-5" />} tone="amber" />
      </div>

      {showFunnel && <FunnelSection data={funnel} periodLabel={period.label} lewat90={lewat90} />}

      <Card>
        <CardHeader title="Performa Referral per Member × Produk" subtitle={period.label} />
        <Table className="mt-3">
          <THead>
            <tr>
              <Th>Member</Th><Th>Produk</Th><Th className="text-right">Klik</Th><Th className="text-right">Klik valid</Th>
              <Th className="text-right">Leads</Th><Th className="text-right">Join</Th><Th className="text-right">Klik → Leads</Th><Th className="text-right">Leads → Join</Th>
            </tr>
          </THead>
          <tbody>
            {pairs.length === 0 && <EmptyRow colSpan={8} text="Belum ada kunjungan referral pada periode ini." />}
            {pairs.map((r) => {
              const a = affMap.get(r.affiliateId);
              return (
                <tr key={key(r.affiliateId, r.productId)} className="hover:bg-slate-50/60">
                  <Td>
                    <Link href={`/admin/affiliates/${r.affiliateId}`} className="font-semibold text-slate-900 hover:text-brand-600">{a?.name ?? `#${r.affiliateId}`}</Link>
                    <span className="block font-mono text-[11px] text-slate-400">{a?.code}</span>
                  </Td>
                  <Td>{prodMap.get(r.productId)}</Td>
                  <Td className="text-right">{number(r._count)}</Td>
                  <Td className="text-right">{number(r.valid)}</Td>
                  <Td className="text-right">{number(r.leads)}</Td>
                  <Td className="text-right">{number(r.paid)}</Td>
                  <Td className="text-right">{pct(r.leads, r.valid)}</Td>
                  <Td className="text-right">{pct(r.paid, r.leads)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Sumber Trafik (UTM Source)" subtitle="Klik valid" />
          <div className="space-y-3 p-5">
            {bySource.length === 0 && <p className="text-sm text-slate-400">Belum ada data.</p>}
            {bySource.map((r) => (
              <Bar key={r.utmSource ?? "-"} label={r.utmSource ?? "(langsung / tanpa UTM)"} value={r._count} total={sourceTotal} />
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Kategori Perangkat" subtitle="Klik valid" />
          <div className="space-y-3 p-5">
            {byDevice.length === 0 && <p className="text-sm text-slate-400">Belum ada data.</p>}
            {byDevice.map((r) => (
              <Bar key={r.deviceCategory ?? "-"} label={{ mobile: "Mobile", desktop: "Desktop", tablet: "Tablet", bot: "Bot" }[r.deviceCategory ?? ""] ?? "Tidak diketahui"} value={r._count} total={deviceTotal} />
            ))}
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="Kunjungan Terbaru" subtitle="20 kunjungan terakhir" />
        <Table className="mt-3">
          <THead>
            <tr><Th>Waktu</Th><Th>Member</Th><Th>Produk</Th><Th>Visitor</Th><Th>UTM</Th><Th>Perangkat</Th><Th>Status</Th></tr>
          </THead>
          <tbody>
            {recent.length === 0 && <EmptyRow colSpan={7} />}
            {recent.map((v) => (
              <tr key={v.id}>
                <Td className="whitespace-nowrap text-xs">{fmtDateTime(v.createdAt)}</Td>
                <Td className="text-xs"><Link href={`/admin/affiliates/${v.affiliate.id}`} className="hover:text-brand-600">{v.affiliate.name}</Link> <span className="font-mono text-slate-400">{v.affiliate.code}</span></Td>
                <Td className="text-xs">{v.product.code}</Td>
                <Td className="font-mono text-[11px] text-slate-500">{v.visitorId.slice(0, 10)}…</Td>
                <Td className="text-xs">{[v.utmSource, v.utmCampaign].filter(Boolean).join(" / ") || "-"}</Td>
                <Td className="text-xs">{v.deviceCategory ?? "-"}</Td>
                <Td>{v.isCounted ? <StatusBadge status="ACTIVE" label="Valid" /> : <StatusBadge status="REJECTED" label="Tidak dihitung" />}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}

function Bar({ label, value, total }: { label: string; value: number; total: number }) {
  const w = total ? Math.max(2, (value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="text-slate-500">{number(value)} · {total ? ((value / total) * 100).toFixed(1) : 0}%</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${w}%` }} /></div>
    </div>
  );
}
