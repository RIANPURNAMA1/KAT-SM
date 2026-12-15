import { requirePage } from "@/lib/auth";
import FollowUpClient from "./FollowUpClient";

export const metadata = { title: "Follow Up Peserta · Bisnis di Korea" };
export const dynamic = "force-dynamic";

/** Salinan halaman Follow Up Peserta admin BDK; data & aksi lewat API BDK (proxy /api/bdk). */
export default async function Page() {
  await requirePage("lead");
  return <FollowUpClient />;
}
