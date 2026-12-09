import { requirePage } from "@/lib/auth";
import DokumentasiClient from "./DokumentasiClient";

export const metadata = { title: "Dokumentasi Fitur · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Dokumentasi Fitur admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function BdkDokumentasi() {
  await requirePage("lead");
  return <DokumentasiClient />;
}
