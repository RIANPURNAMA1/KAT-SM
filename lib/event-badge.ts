import "server-only";
import { prisma } from "./db";
import { buatPdfBadge } from "./event-badge-pdf";

/**
 * Respons PDF badge seluruh peserta event yang tidak batal (urut nama, memudahkan pembagian).
 * `?cetak=1` membuka PDF di tab browser; tanpa itu diunduh. Pemanggil wajib sudah memeriksa akses.
 */
export async function responBadge(eventId: number, req: Request): Promise<Response> {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, name: true } });
  if (!event) return new Response("Event tidak ditemukan.", { status: 404 });
  const rows = await prisma.eventParticipant.findMany({
    where: { eventId, status: { not: "CANCELLED" } },
    select: { name: true, regency: true, province: true },
    orderBy: { name: "asc" },
  });
  if (!rows.length) return new Response("Belum ada peserta untuk dibuatkan badge.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });

  const pdf = buatPdfBadge(event.name, rows.map((r) => ({ name: r.name, kota: r.regency, provinsi: r.province })));
  const nama = event.name.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || `event-${event.id}`;
  const cara = new URL(req.url).searchParams.has("cetak") ? "inline" : "attachment";
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${cara}; filename="Badge-${nama}.pdf"`, "Cache-Control": "no-store" },
  });
}
