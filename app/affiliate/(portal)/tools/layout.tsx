import { redirect } from "next/navigation";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";

export default async function ToolsLayout({ children }: { children: React.ReactNode }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/affiliate");
  return <>{children}</>;
}
