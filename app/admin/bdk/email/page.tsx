import { requirePage } from "@/lib/auth";
import EmailClient from "./EmailClient";

export const metadata = { title: "Notifikasi Email · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Notifikasi Email admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function BdkEmail() {
  await requirePage("lead");
  return <EmailClient />;
}
