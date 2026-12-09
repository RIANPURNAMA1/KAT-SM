import Link from "next/link";
import { Download, Percent, Undo2, Coins, Receipt } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, rupiah } from "@/lib/format";
import { Card, PageHeader, StatCard, StatusBadge, Table, THead, Th, Td, EmptyRow, Badge, LinkButton, Alert } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, type SP } from "@/components/list";
import { PeriodFilter } from "@/components/PeriodFilter";
import { toQuery } from "@/components/f2/helpers";
import { commissionWhere } from "./query";

export const metadata = { title: "Komisi" };

export default async function CommissionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("commission");
  const sp = await searchParams;
  const { where, period } = commissionWhere(sp);
  const { skip, take } = pageOf(sp);

  const [rows, total, credited, reversed, products, affiliates] = await Promise.all([
    prisma.commission.findMany({
      where, skip, take, orderBy: { createdAt: "desc" },
      include: {
        order: { select: { id: true, orderNo: true, customerName: true } },
        affiliate: { select: { id: true, name: true, code: true } },
        product: { select: { code: true } },
      },
    }),
    prisma.commission.count({ where }),
    prisma.commission.aggregate({ where: { ...where, status: "CREDITED" }, _sum: { amount: true, baseAmount: true }, _count: true }),
    prisma.commission.aggregate({ where: { ...where, status: "REVERSED" }, _sum: { amount: true }, _count: true }),
    prisma.product.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true } }),
    prisma.affiliate.findMany({ where: { code: { not: null } }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true } }),
  ]);

  return (
    <>
      <PageHeader
        title="Komisi"
        subtitle="Komisi dihitung otomatis dari transaksi PAID dan langsung masuk ke saldo iklan affiliate."
        actions={
          <>
            <PeriodFilter label={period.label} defaultKey="all" />
            {can(admin, "commission", "export") && (
              <LinkButton href={`/admin/commissions/export${toQuery(sp)}`} variant="secondary" prefetch={false}>
                <Download className="h-4 w-4" /> Ekspor
              </LinkButton>
            )}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Komisi Aktif" value={rupiah(credited._sum.amount)} icon={<Coins className="h-5 w-5" />} tone="green" hint={`${credited._count} transaksi`} />
        <StatCard label="Komisi Dibalik" value={rupiah(reversed._sum.amount)} icon={<Undo2 className="h-5 w-5" />} tone="red" hint={`${reversed._count} transaksi (refund)`} />
        <StatCard label="Total Dasar Perhitungan" value={rupiah(credited._sum.baseAmount)} icon={<Receipt className="h-5 w-5" />} />
        <StatCard
          label="Rata-rata Persentase Efektif"
          value={credited._sum.baseAmount ? `${(((credited._sum.amount ?? 0) / credited._sum.baseAmount) * 100).toFixed(1)}%` : "N/A"}
          icon={<Percent className="h-5 w-5" />}
          tone="cyan"
        />
      </div>

      <div className="mb-4">
        <Alert tone="blue">Komisi tidak dapat dicairkan ke rekening pada versi ini — seluruhnya dialokasikan sebagai saldo iklan (lihat menu Saldo Iklan).</Alert>
      </div>

      <Card>
        <FilterBar sp={sp} placeholder="Cari no. order, pelanggan, affiliate...">
          <FilterSelect name="affiliate" sp={sp} all="Semua affiliate" options={affiliates.map((a) => [String(a.id), `${a.code} — ${a.name}`])} />
          <FilterSelect name="product" sp={sp} all="Semua produk" options={products.map((p) => [String(p.id), p.code])} />
          <FilterSelect name="status" sp={sp} all="Semua status" options={[["CREDITED", "Aktif (dikreditkan)"], ["REVERSED", "Dibalik"]]} />
        </FilterBar>
        <Table>
          <THead>
            <tr>
              <Th>Order</Th><Th>Affiliate</Th><Th>Produk</Th><Th>Dasar</Th><Th className="text-right">Nilai Dasar</Th>
              <Th className="text-right">%</Th><Th className="text-right">Komisi</Th><Th>Atribusi</Th><Th>Status</Th><Th>Tanggal</Th>
            </tr>
          </THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={10} />}
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/60">
                <Td>
                  <Link href={`/admin/sales/${c.order.id}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline">{c.order.orderNo}</Link>
                  <div className="text-xs text-slate-500">{c.order.customerName}</div>
                </Td>
                <Td>
                  <Link href={`/admin/wallets/${c.affiliate.id}`} className="hover:text-brand-600">
                    <div className="font-medium">{c.affiliate.name}</div>
                    <div className="text-xs text-slate-500">{c.affiliate.code}</div>
                  </Link>
                </Td>
                <Td className="font-semibold">{c.product.code}</Td>
                <Td><Badge tone={c.baseType === "GROSS" ? "blue" : "violet"}>{c.baseType === "GROSS" ? "Bruto" : "Neto"}</Badge></Td>
                <Td className="text-right">{rupiah(c.baseAmount)}</Td>
                <Td className="text-right">{Number(c.percent)}%</Td>
                <Td className={`text-right font-semibold ${c.status === "REVERSED" ? "text-slate-400 line-through" : "text-emerald-600"}`}>{rupiah(c.amount)}</Td>
                <Td className="text-[11px] text-slate-500">{c.attributionRule}</Td>
                <Td>
                  <StatusBadge status={c.status} label={c.status === "CREDITED" ? "Dikreditkan" : "Dibalik"} />
                  {c.reversalReason && <div className="mt-1 max-w-[180px] text-[11px] text-slate-400">{c.reversalReason}</div>}
                </Td>
                <Td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(c.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/commissions" />
      </Card>
    </>
  );
}
