import { requirePage } from "@/lib/auth";
import PendaftarClient from "./PendaftarClient";

export const metadata = { title: "Data Pendaftar · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Data Pendaftar admin BDK; semua data & aksi lewat API BDK (proxy /api/bdk). */
export default async function BdkPendaftar() {
  await requirePage("lead");
  return <PendaftarClient />;
}
