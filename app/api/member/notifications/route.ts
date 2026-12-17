import { NextResponse } from "next/server";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { memberNotifications } from "@/lib/services/member-notif";
import { getLocale } from "next-intl/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Feed notifikasi untuk member yang login (lonceng di header portal member). */
export async function GET() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await memberNotifications(aff.id, aff.code, await getLocale());
  return NextResponse.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
}
