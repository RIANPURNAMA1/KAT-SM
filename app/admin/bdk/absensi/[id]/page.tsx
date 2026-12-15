import { requirePage } from "@/lib/auth";
import AbsensiDetailClient from "./AbsensiDetailClient";

export const metadata = { title: "Absensi BP · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Absensi BP admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function Page() {
  await requirePage("lead");
  return <AbsensiDetailClient />;
}
