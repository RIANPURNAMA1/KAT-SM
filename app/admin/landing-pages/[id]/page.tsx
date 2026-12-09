import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { LANDING_STATUS_LABEL, LANDING_TEMPLATE_LABEL } from "@/lib/services/landing";
import { Card, PageHeader, StatusBadge, btnClass } from "@/components/ui";
import { ActionButton, CopyButton } from "@/components/forms";
import { LandingForm } from "../LandingForm";
import { deleteLandingPage, setLandingStatus } from "../actions";

export const metadata = { title: "Ubah Landing Page" };

export default async function EditLandingPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("landing");
  const { id } = await params;
  const page = await prisma.landingPage.findUnique({ where: { id: Number(id) } });
  if (!page) notFound();
  const leads = await prisma.lead.count({ where: { landingPageId: page.id } });
  const canUpdate = can(admin, "landing", "update");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100";
  const url = `${appUrl}/p/${page.slug}`;

  return (
    <>
      <PageHeader
        title={page.title}
        subtitle={<span className="inline-flex items-center gap-2">{LANDING_TEMPLATE_LABEL[page.template]} · <StatusBadge status={page.status} label={LANDING_STATUS_LABEL[page.status]} /> · {leads} leads</span>}
        back={{ href: "/admin/landing-pages", label: "Daftar landing page" }}
        actions={
          <>
            <Link href={`/p/${page.slug}?preview=1`} target="_blank" className={btnClass("secondary")}>Preview <ExternalLink className="h-3.5 w-3.5" /></Link>
            {canUpdate && page.status !== "PUBLISHED" && <ActionButton action={setLandingStatus} fields={{ id: page.id, status: "PUBLISHED" }} label="Publikasikan" variant="primary" size="md" confirm="Publikasikan halaman ini?" />}
            {canUpdate && page.status === "PUBLISHED" && <ActionButton action={setLandingStatus} fields={{ id: page.id, status: "INACTIVE" }} label="Nonaktifkan" variant="secondary" size="md" confirm="Nonaktifkan halaman? Pengunjung tidak dapat mengaksesnya." />}
            {canUpdate && page.status === "INACTIVE" && <ActionButton action={setLandingStatus} fields={{ id: page.id, status: "DRAFT" }} label="Jadikan draft" size="md" />}
            {can(admin, "landing", "delete") && page.status !== "PUBLISHED" && <ActionButton action={deleteLandingPage} fields={{ id: page.id }} label="Hapus" variant="danger" size="md" confirm="Hapus halaman ini permanen?" />}
          </>
        }
      />
      <Card className="mb-5 flex flex-wrap items-center gap-3 p-4">
        <span className="text-xs font-semibold text-slate-500">URL publik</span>
        <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-50 px-2 py-1.5 text-xs text-slate-700">{url}</code>
        <CopyButton text={url} />
        <span className="text-xs text-slate-400">Affiliate: tambahkan <code>?ref=KODE</code> · Dipublikasikan {fmtDateTime(page.publishedAt)}</span>
      </Card>
      {canUpdate ? <LandingForm page={page} /> : <Card className="p-5 text-sm text-slate-500">Anda hanya memiliki akses lihat.</Card>}
    </>
  );
}
