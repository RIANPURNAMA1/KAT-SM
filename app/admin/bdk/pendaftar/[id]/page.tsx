import { requirePage } from "@/lib/auth";
import DetailClient from "./DetailClient";

export const metadata = { title: "Detail Pendaftar · Bisnis di Korea" };
export const dynamic = "force-dynamic";

export default async function BdkPendaftarDetail() {
  await requirePage("lead");
  return <DetailClient />;
}
