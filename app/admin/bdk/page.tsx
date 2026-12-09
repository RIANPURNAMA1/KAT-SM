import { requirePage } from "@/lib/auth";
import { bdkDashboard } from "@/lib/bdk";
import { PageHeader } from "@/components/ui";
import { BdkError, bdkNotReady } from "./shared";
import BdkDashboard from "./BdkDashboard";

export const metadata = { title: "Bisnis di Korea" };
export const dynamic = "force-dynamic";

const SUB = "Ringkasan program Bisnis di Korea (bisnisdikorea.com), dibaca langsung dari database BDK.";

export default async function BdkHome() {
  await requirePage("lead");
  const off = bdkNotReady("Bisnis di Korea", SUB);
  if (off) return off;
  let d: Awaited<ReturnType<typeof bdkDashboard>>;
  try { d = await bdkDashboard(); } catch (e) { console.error("[bdk]", e); return <BdkError title="Bisnis di Korea" />; }
  return (
    <>
      <PageHeader title="Bisnis di Korea" subtitle={SUB} />
      <BdkDashboard stats={d.stats} statusOptions={d.statusList} />
    </>
  );
}
