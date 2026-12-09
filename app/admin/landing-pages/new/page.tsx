import { requirePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { LandingForm } from "../LandingForm";

export const metadata = { title: "Buat Landing Page" };

export default async function NewLandingPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  await requirePage("landing", "create");
  const { event } = await searchParams;
  return (
    <>
      <PageHeader title="Buat Landing Page" subtitle="Pilih template lalu isi konten. Halaman dibuat sebagai Draft." back={{ href: "/admin/landing-pages", label: "Daftar landing page" }} />
      <LandingForm defaultEventId={event ? Number(event) || undefined : undefined} />
    </>
  );
}
