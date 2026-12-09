import Link from "next/link";
import { ExternalLink, Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { LANDING_STATUS_LABEL, LANDING_TEMPLATE_LABEL } from "@/lib/services/landing";
import { Card, EmptyRow, LinkButton, PageHeader, StatusBadge, Table, Td, Th, THead, Badge } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, sp1, type SP } from "@/components/list";

export const metadata = { title: "Landing Page" };

export default async function LandingPagesList({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("landing");
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const q = sp1(sp, "q");
  const where: Prisma.LandingPageWhereInput = {
    ...(q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }] } : {}),
    ...(sp1(sp, "template") ? { template: sp1(sp, "template") as never } : {}),
    ...(sp1(sp, "status") ? { status: sp1(sp, "status") as never } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.landingPage.findMany({ where, skip, take, orderBy: { updatedAt: "desc" }, include: { product: true, event: true } }),
    prisma.landingPage.count({ where }),
  ]);
  const leadCounts = await prisma.lead.groupBy({ by: ["landingPageId"], where: { landingPageId: { in: rows.map((r) => r.id) } }, _count: true });

  return (
    <>
      <PageHeader
        title="Landing Page Builder"
        subtitle="Buat halaman pendaftaran berbasis template untuk produk dan event."
        actions={can(admin, "landing", "create") && <LinkButton href="/admin/landing-pages/new"><Plus className="h-4 w-4" /> Buat Halaman</LinkButton>}
      />
      <Card>
        <FilterBar sp={sp} placeholder="Cari judul / slug...">
          <FilterSelect name="template" sp={sp} options={Object.entries(LANDING_TEMPLATE_LABEL)} all="Semua template" />
          <FilterSelect name="status" sp={sp} options={Object.entries(LANDING_STATUS_LABEL)} all="Semua status" />
        </FilterBar>
        <Table>
          <THead><tr><Th>Halaman</Th><Th>Template</Th><Th>Terhubung ke</Th><Th>Leads</Th><Th>Diperbarui</Th><Th>Status</Th><Th /></tr></THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={7} text="Belum ada landing page." />}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <Td>
                  <Link href={`/admin/landing-pages/${r.id}`} className="font-semibold text-slate-900 hover:text-brand-600">{r.title}</Link>
                  <p className="text-xs text-slate-400">/p/{r.slug}</p>
                </Td>
                <Td><Badge tone="blue">{r.template}</Badge></Td>
                <Td>{r.product ? `Produk ${r.product.code}` : r.event ? r.event.name : "-"}</Td>
                <Td>{leadCounts.find((l) => l.landingPageId === r.id)?._count ?? 0}</Td>
                <Td className="whitespace-nowrap">{fmtDate(r.updatedAt)}</Td>
                <Td><StatusBadge status={r.status} label={LANDING_STATUS_LABEL[r.status]} /></Td>
                <Td className="text-right">
                  <Link href={`/p/${r.slug}${r.status === "PUBLISHED" ? "" : "?preview=1"}`} target="_blank" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">
                    {r.status === "PUBLISHED" ? "Buka" : "Preview"} <ExternalLink className="h-3 w-3" />
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/landing-pages" />
      </Card>
    </>
  );
}
