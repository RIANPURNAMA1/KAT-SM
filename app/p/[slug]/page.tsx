import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { parseContent } from "@/lib/services/landing";
import { TEMPLATES } from "@/components/landing/Templates";
import { LeadForm } from "@/components/landing/LeadForm";
import { submitLandingLead } from "./actions";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  return prisma.landingPage.findUnique({ where: { slug }, include: { product: true, event: true } });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await load(slug);
  if (!page) return { title: "Halaman tidak ditemukan" };
  const c = parseContent(page.content);
  return {
    title: c.headline || page.title,
    description: c.subheadline || undefined,
    openGraph: c.bannerUrl ? { images: [c.bannerUrl] } : undefined,
    robots: page.status === "PUBLISHED" ? undefined : { index: false },
  };
}

export default async function PublicLandingPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ref?: string; preview?: string }> }) {
  const { slug } = await params;
  const { ref, preview } = await searchParams;
  const page = await load(slug);
  if (!page) notFound();
  const isPreview = page.status !== "PUBLISHED";
  if (isPreview) {
    // Draft/nonaktif hanya boleh dilihat admin dalam mode preview.
    if (preview !== "1" || !(await getCurrentAdmin())) notFound();
  }
  const c = parseContent(page.content);
  const refCode = (ref ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  const Template = TEMPLATES[page.template];

  let action: React.ReactNode;
  if (page.event) {
    const href = `/tiket/${page.event.slug}${refCode ? `?ref=${refCode}` : ""}`;
    action = (
      <Link href={href} className="inline-flex h-12 items-center justify-center rounded-md bg-brand-500 px-7 text-sm font-bold text-white shadow-lg transition hover:bg-brand-600">
        {c.ctaText || "Beli Tiket"}
      </Link>
    );
  } else {
    action = (
      <LeadForm
        action={submitLandingLead}
        landingPageId={page.id}
        refCode={refCode}
        showEmail={c.showEmail}
        showCity={c.showCity}
        ctaText={c.ctaText || "Daftar Sekarang"}
        disabled={isPreview}
        accent={page.template === "AJS" ? "bg-emerald-500 hover:bg-emerald-600" : "bg-brand-500 hover:bg-brand-600"}
      />
    );
  }

  return (
    <>
      {isPreview && (
        <div className="sticky top-0 z-50 bg-amber-400 px-4 py-2 text-center text-xs font-semibold text-slate-900">
          Mode preview — halaman berstatus {page.status}. Pengunjung belum dapat melihat halaman ini.
        </div>
      )}
      <Template
        c={c}
        title={page.title}
        action={action}
        eventInfo={page.event ? { when: `${fmtDateTime(page.event.startAt)} WIB`, location: page.event.location } : null}
      />
    </>
  );
}
