import { requirePage } from "@/lib/auth";
import NotifikasiClient from "./NotifikasiClient";

export const metadata = { title: "Notifikasi WA · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Notifikasi WA admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function BdkNotifikasi() {
  await requirePage("lead");
  return <NotifikasiClient />;
}
