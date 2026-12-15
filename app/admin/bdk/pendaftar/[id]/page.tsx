import { requirePage } from "@/lib/auth";
import DetailClient from "./DetailClient";

export const metadata = { title: "Detail Pendaftar · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman detail pendaftar admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function BdkPendaftarDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("lead");
  const { id } = await params;
  return <DetailClient params={{ id }} />;
}
