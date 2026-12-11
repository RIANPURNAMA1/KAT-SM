import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { bdkConfigured, bdkStats, syncBdkPrice } from "@/lib/bdk";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDate, number, rupiah } from "@/lib/format";
import { inPeriod, resolvePeriod } from "@/lib/period";
import { Card, CardBody, EmptyRow, PageHeader, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { PeriodFilter } from "@/components/PeriodFilter";
import { sp1, type SP } from "@/components/list";
import { CreateProductButton, EditProductButton } from "@/components/product/ProductForm";
import { toggleProductStatus } from "./actions";

export const metadata = { title: "Program" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("product");
  const sp = await searchParams;
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") }, "all");
  const range = inPeriod(period);

  await syncBdkPrice();
  const [products, visits, leads, paid, comm, affiliates] = await Promise.all([
    prisma.product.findMany({ orderBy: { createdAt: "asc" }, include: { landingPages: { where: { status: "PUBLISHED" }, select: { slug: true } } } }),
    prisma.referralVisit.groupBy({ by: ["productId"], where: { createdAt: range, isCounted: true }, _count: true }),
    prisma.lead.groupBy({ by: ["productId"], where: { createdAt: range }, _count: true }),
    prisma.order.groupBy({ by: ["productId"], where: { status: "PAID", type: "PRODUCT", paidAt: range }, _count: true, _sum: { totalAmount: true } }),
    prisma.commission.groupBy({ by: ["productId"], where: { status: "CREDITED", createdAt: range }, _sum: { amount: true } }),
    prisma.affiliateProduct.groupBy({ by: ["productId"], _count: true }),
  ]);
  const hasBdk = products.some((p) => p.code === "BDK");
  const bdk = hasBdk && bdkConfigured() ? await bdkStats().catch(() => null) : null;
  const g = <T extends { productId: number | null }>(rows: T[], id: number) => rows.find((r) => r.productId === id);

  const canUpdate = can(admin, "product", "update");

  return (
    <>
      <PageHeader
        title="Program"
        subtitle="Program member yang dapat dikonfigurasi: harga, komisi, dan tujuan referral."
        actions={
          <>
            <PeriodFilter label={period.label} defaultKey="all" />
            {can(admin, "product", "create") && <CreateProductButton />}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {products.map((p) => {
          const pd = g(paid, p.id);
          return (
            <Card key={p.id}>
              <CardBody>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-brand-600">{p.code}</p>
                    <h3 className="truncate text-base font-semibold text-slate-900">{p.name}</h3>
                  </div>
                  <StatusBadge status={p.status} label={p.status === "ACTIVE" ? "Aktif" : "Nonaktif"} />{p.comingSoon && <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700">Coming soon</span>}
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-900">{rupiah(p.price)}</span>
                  <span className="text-xs text-slate-500">komisi {Number(p.commissionPercent)}% ({p.commissionBase === "GROSS" ? "bruto" : "setelah diskon"})</span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-3 text-center">
                  <div><p className="text-[11px] text-slate-500">Leads</p><p className="font-semibold">{number(g(leads, p.id)?._count ?? 0)}</p></div>
                  <div><p className="text-[11px] text-slate-500">Join</p><p className="font-semibold">{number(pd?._count ?? 0)}</p></div>
                  <div><p className="text-[11px] text-slate-500">Member</p><p className="font-semibold">{number(g(affiliates, p.id)?._count ?? 0)}</p></div>
                </div>
                {p.code === "BDK" && (
                  <div className="mt-3 rounded-md border border-slate-200 p-3">
                    <p className="text-xs font-semibold text-slate-700">Pendaftar di bisnisdikorea.com</p>
                    <p className="text-[11px] text-slate-400">Harga program mengikuti harga aktivasi di Pengaturan BDK.</p>
                    {bdk ? (
                      <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                        <div><p className="text-[11px] text-slate-500">Daftar</p><p className="font-semibold">{number(bdk.total)}</p></div>
                        <div><p className="text-[11px] text-slate-500">Aktif</p><p className="font-semibold text-emerald-600">{number(bdk.aktif)}</p></div>
                        <div><p className="text-[11px] text-slate-500">Belum bayar</p><p className="font-semibold text-amber-600">{number(bdk.belum)}</p></div>
                        <div><p className="text-[11px] text-slate-500">Waiting</p><p className="font-semibold">{number(bdk.waiting)}</p></div>
                      </div>
                    ) : <p className="mt-1 text-xs text-slate-500">Koneksi database BDK belum aktif.</p>}
                    <Link href="/admin/bdk" className="mt-2 inline-block text-xs font-medium text-brand-600 hover:underline">Lihat semua data BDK →</Link>
                    <p className="mt-1 text-[11px] text-slate-400">Member cukup mengambil program ini di menu Program, lalu membuat link: /r/KODE/BDK</p>
                  </div>
                )}
                {p.externalUrl && (
                  <a href={p.externalUrl} target="_blank" className="mt-3 flex items-center gap-1 truncate text-xs text-slate-500 hover:text-brand-600">
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" /> {p.externalUrl}
                  </a>
                )}
                {p.landingPages.length > 0 && <p className="mt-1 text-xs text-slate-500">Landing page: /p/{p.landingPages[0].slug}</p>}
                {canUpdate && (
                  <div className="mt-4 flex gap-2">
                    <EditProductButton
                      p={{ id: p.id, code: p.code, name: p.name, description: p.description, price: p.price, commissionPercent: Number(p.commissionPercent), commissionBase: p.commissionBase, externalUrl: p.externalUrl, imageUrl: p.imageUrl, comingSoon: p.comingSoon }}
                    />
                    <ActionButton
                      action={toggleProductStatus}
                      fields={{ id: p.id }}
                      label={p.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                      variant={p.status === "ACTIVE" ? "ghost" : "success"}
                      confirm={p.status === "ACTIVE" ? `Nonaktifkan ${p.code}? Referral link program ini tidak akan mencatat kunjungan.` : undefined}
                    />
                  </div>
                )}
              </CardBody>
            </Card>
          );
        })}
      </div>

      <Card>
        <div className="px-5 pt-5">
          <h3 className="text-[15px] font-semibold text-slate-900">Performa Program</h3>
          <p className="text-xs text-slate-500">{period.label}</p>
        </div>
        <Table className="mt-3">
          <THead>
            <tr>
              <Th>Program</Th><Th className="text-right">Klik valid</Th><Th className="text-right">Leads</Th><Th className="text-right">Join (lunas)</Th>
              <Th className="text-right">Konversi</Th><Th className="text-right">Revenue</Th><Th className="text-right">Komisi</Th><Th>Dibuat</Th>
            </tr>
          </THead>
          <tbody>
            {products.length === 0 && <EmptyRow colSpan={8} />}
            {products.map((p) => {
              const l = g(leads, p.id)?._count ?? 0;
              const pd = g(paid, p.id);
              return (
                <tr key={p.id}>
                  <Td><span className="font-semibold">{p.code}</span> <span className="text-xs text-slate-400">{p.name}</span></Td>
                  <Td className="text-right">{number(g(visits, p.id)?._count ?? 0)}</Td>
                  <Td className="text-right">{number(l)}</Td>
                  <Td className="text-right">{number(pd?._count ?? 0)}</Td>
                  <Td className="text-right">{l ? `${(((pd?._count ?? 0) / l) * 100).toFixed(1)}%` : "N/A"}</Td>
                  <Td className="text-right">{rupiah(pd?._sum.totalAmount ?? 0)}</Td>
                  <Td className="text-right">{rupiah(g(comm, p.id)?._sum.amount ?? 0)}</Td>
                  <Td className="text-xs">{fmtDate(p.createdAt)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
