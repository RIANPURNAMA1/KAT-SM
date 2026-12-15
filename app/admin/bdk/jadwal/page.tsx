import { requirePage } from "@/lib/auth";
import JadwalClient from "./JadwalClient";

export const metadata = { title: "Jadwal Business Presentation · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Jadwal Business Presentation admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function Page() {
  await requirePage("lead");
  return <JadwalClient />;
}
