import { getCurrentAdmin, can } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { kehadiranPeserta } from "@/lib/services/checkin";
import { buatPdfAbsensiManual } from "@/lib/event-absensi-manual-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * PDF daftar hadir manual (lembar paraf), cadangan bila absensi QR bermasalah.
 * Berisi semua peserta yang tidak batal (urut nama) + baris kosong untuk peserta tambahan.
 * `?kosong=N` mengatur jumlah baris kosong (0–100, bawaan 10).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin, "event", "view")) return new Response("Tidak diizinkan.", { status: 403 });
  const id = Number((await params).id) || 0;
  const event = await prisma.event.findUnique({ where: { id }, select: { id: true, name: true, startAt: true, endAt: true, location: true } });
  if (!event) return new Response("Event tidak ditemukan.", { status: 404 });

  const kosongParam = new URL(req.url).searchParams.get("kosong");
  const barisKosong = kosongParam === null ? 10 : Math.min(100, Math.max(0, Math.floor(Number(kosongParam) || 0)));

  const [peserta, hadir] = await Promise.all([
    prisma.eventParticipant.findMany({
      where: { eventId: id, status: { not: "CANCELLED" } },
      select: { id: true, name: true, whatsapp: true, ticketCode: true, regency: true, status: true },
      orderBy: { name: "asc" },
    }),
    kehadiranPeserta(id),
  ]);

  const pdf = buatPdfAbsensiManual({
    name: event.name,
    startAt: event.startAt,
    endAt: event.endAt,
    location: event.location,
    barisKosong,
    dicetakOleh: admin.name,
    peserta: peserta.map((p) => ({
      name: p.name,
      whatsapp: p.whatsapp,
      ticketCode: p.ticketCode,
      kota: p.regency,
      hadirPukul: p.status === "ATTENDED" ? hadir.get(p.id)?.at ?? null : null,
    })),
  });

  const nama = event.name.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || `event-${event.id}`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Daftar-Hadir-${nama}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
