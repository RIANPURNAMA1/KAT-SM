import { responBadge } from "@/lib/event-badge";
import { aksesPanitia } from "@/lib/services/event-proposer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** PDF badge peserta untuk panitia event. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const eventId = Number((await params).id) || 0;
  if (!(await aksesPanitia(eventId))) return new Response("Tidak diizinkan.", { status: 403 });
  return responBadge(eventId, req);
}
