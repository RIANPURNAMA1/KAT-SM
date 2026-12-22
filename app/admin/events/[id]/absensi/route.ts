import { getCurrentAdmin, can } from "@/lib/auth";
import { requestBaseUrl } from "@/lib/app-url";
import { checkinAdmin } from "@/lib/services/checkin";
import { buatPdfQrAbsensi } from "@/lib/event-qr-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Poster QR absensi siap cetak (A4), tanpa tampilan admin. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin, "event", "view")) return new Response("Tidak diizinkan.", { status: 403 });
  const ev = await checkinAdmin(Number((await params).id) || 0);
  if (!ev?.token) return new Response("Event tidak ditemukan.", { status: 404 });
  // PDF yang sama dengan unduhan, dibuka di tab browser supaya langsung bisa dicetak.
  const pdf = await buatPdfQrAbsensi({ name: ev.name, url: `${await requestBaseUrl()}/absen/${ev.token}` });
  return new Response(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "content-disposition": "inline", "cache-control": "no-store" } });
}
