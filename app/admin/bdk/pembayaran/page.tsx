import { requirePage } from "@/lib/auth";
import { type SP } from "@/components/list";
import { BdkPayView } from "./BdkPayView";

export const metadata = { title: "Pembayaran · Bisnis di Korea" };
export const dynamic = "force-dynamic";

export default async function BdkPembayaran({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("lead");
  return <BdkPayView sp={await searchParams} />;
}
