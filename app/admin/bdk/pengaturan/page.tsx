import { requirePage } from "@/lib/auth";
import PengaturanClient from "./PengaturanClient";

export const metadata = { title: "Pengaturan · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Pengaturan admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function BdkPengaturan() {
  await requirePage("lead");
  return <PengaturanClient />;
}
