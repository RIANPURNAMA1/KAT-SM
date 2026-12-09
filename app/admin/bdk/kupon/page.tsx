import { requirePage } from "@/lib/auth";
import KuponClient from "./KuponClient";

export const metadata = { title: "Kupon · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Kupon admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function BdkKupon() {
  await requirePage("lead");
  return <KuponClient />;
}
