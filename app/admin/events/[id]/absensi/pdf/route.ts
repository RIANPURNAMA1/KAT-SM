import { getCurrentAdmin, can } from "@/lib/auth";
import { requestBaseUrl } from "@/lib/app-url";
import { checkinAdmin } from "@/lib/services/checkin";
import { buatPdfQrAbsensi } from "@/lib/event-qr-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** PDF poster QR absensi (A4) siap cetak. QR mengarah ke /absen/{token}. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin, "event", "view")) return new Response("Tidak diizinkan.", { status: 403 });
  const ev = await checkinAdmin(Number((await params).id) || 0);
  if (!ev?.token) return new Response("Event tidak ditemukan.", { status: 404 });

  const pdf = await buatPdfQrAbsensi({
    name: ev.name,
    startAt: ev.startAt,
    endAt: ev.endAt,
    location: ev.location,
    url: `${await requestBaseUrl()}/absen/${ev.token}`,
  });
  const nama = ev.name.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || `event-${ev.id}`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="QR-Absensi-${nama}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
