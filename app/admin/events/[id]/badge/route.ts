import { getCurrentAdmin, can } from "@/lib/auth";
import { responBadge } from "@/lib/event-badge";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** PDF badge peserta (8 per lembar A4). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin, "event", "view")) return new Response("Tidak diizinkan.", { status: 403 });
  return responBadge(Number((await params).id) || 0, req);
}
