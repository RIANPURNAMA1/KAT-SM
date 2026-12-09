import Link from "next/link";
import { Download, ShoppingBag, BadgeCheck, Wallet, Clock } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, rupiah } from "@/lib/format";
import { ORDER_STATUS_LABEL } from "@/lib/services/order";
import { Card, PageHeader, StatCard, StatusBadge, Table, THead, Th, Td, EmptyRow, LinkButton } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, type SP } from "@/components/list";
import { PeriodFilter } from "@/components/PeriodFilter";
import { ORDER_TYPE_LABEL, toQuery } from "@/components/f2/helpers";
import { orderWhere } from "./query";

export const metadata = { title: "Pendaftaran & Order" };

export default async function SalesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("sales");
  const sp = await searchParams;
  const { where, period } = orderWhere(sp);
  const { skip, take } = pageOf(sp);

  const [rows, total, paidAgg, pendingAgg, joined, products, affiliates] = await Promise.all([
    prisma.order.findMany({
      where, skip, take, orderBy: { createdAt: "desc" },
      include: {
        product: { select: { code: true } },
        affiliate: { select: { id: true, name: true, code: true } },
        ticketType: { select: { name: true, event: { select: { name: true } } } },
      },
    }),
    prisma.order.count({ where }),
    prisma.order.aggregate({ where: { ...where, status: "PAID" }, _sum: { totalAmount: true }, _count: true }),
    prisma.order.aggregate({ where: { ...where, status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] } }, _sum: { totalAmount: true }, _count: true }),
    prisma.order.count({ where: { ...where, joinedProgramAt: { not: null }, status: "PAID" } }),
    prisma.product.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true } }),
    prisma.affiliate.findMany({ where: { code: { not: null } }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true } }),
  ]);

  return (
    <>
      <PageHeader
        title="Pendaftaran & Order"
        subtitle="Order pendaftaran program (BDK/AJS), kuota tiket affiliate, dan penjualan tiket."
        actions={
          <>
            <PeriodFilter label={period.label} defaultKey="all" />
            {can(admin, "sales", "export") && (
              <LinkButton href={`/admin/sales/export${toQuery(sp)}`} variant="secondary" prefetch={false}>
                <Download className="h-4 w-4" /> Ekspor
              </LinkButton>
            )}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Total Order" value={total.toLocaleString("id-ID")} icon={<ShoppingBag className="h-5 w-5" />} hint={period.label} />
        <StatCard label="Revenue (Lunas)" value={rupiah(paidAgg._sum.totalAmount)} icon={<Wallet className="h-5 w-5" />} tone="green" hint={`${paidAgg._count} order lunas`} />
        <StatCard label="Join Program" value={joined.toLocaleString("id-ID")} icon={<BadgeCheck className="h-5 w-5" />} tone="cyan" />
        <StatCard label="Menunggu Pembayaran" value={rupiah(pendingAgg._sum.totalAmount)} icon={<Clock className="h-5 w-5" />} tone="amber" hint={`${pendingAgg._count} order`} />
      </div>

      <Card>
        <FilterBar sp={sp} placeholder="Cari no. order, nama, WhatsApp, ref. eksternal...">
          <FilterSelect name="type" sp={sp} all="Semua jenis" options={Object.entries(ORDER_TYPE_LABEL)} />
          <FilterSelect name="status" sp={sp} all="Semua status" options={Object.entries(ORDER_STATUS_LABEL)} />
          <FilterSelect name="product" sp={sp} all="Semua produk" options={products.map((p) => [String(p.id), p.code])} />
          <FilterSelect name="affiliate" sp={sp} all="Semua affiliate" options={[["none", "Tanpa affiliate"], ...affiliates.map((a) => [String(a.id), `${a.code} — ${a.name}`] as [string, string])]} />
        </FilterBar>
        <Table>
          <THead>
            <tr><Th>No. Order</Th><Th>Pelanggan</Th><Th>Item</Th><Th>Affiliate</Th><Th className="text-right">Total</Th><Th>Status</Th><Th>Tanggal</Th></tr>
          </THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={7} />}
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50/60">
                <Td>
                  <Link href={`/admin/sales/${o.id}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline">{o.orderNo}</Link>
                  <div className="text-[11px] text-slate-400">{ORDER_TYPE_LABEL[o.type]}</div>
                </Td>
                <Td>
                  <div className="font-medium text-slate-900">{o.customerName}</div>
                  <div className="text-xs text-slate-500">+{o.customerWhatsapp}</div>
                </Td>
                <Td className="text-xs">
                  {o.product ? <span className="font-semibold">{o.product.code}</span> : o.ticketType ? <>{o.ticketType.event.name}<br /><span className="text-slate-400">{o.ticketType.name} × {o.quantity}</span></> : "-"}
                </Td>
                <Td className="text-xs">{o.affiliate ? <Link className="hover:text-brand-600" href={`/admin/affiliates/${o.affiliate.id}`}>{o.affiliate.name}<br /><span className="text-slate-400">{o.affiliate.code}</span></Link> : <span className="text-slate-400">Pusat</span>}</Td>
                <Td className="text-right font-semibold">{rupiah(o.totalAmount)}</Td>
                <Td><StatusBadge status={o.status} label={ORDER_STATUS_LABEL[o.status]} /></Td>
                <Td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(o.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/sales" />
      </Card>
    </>
  );
}
