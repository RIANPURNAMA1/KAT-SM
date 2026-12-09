import { prisma } from "../db";
import { slugify } from "../utils";

export const EVENT_CATEGORY_LABEL: Record<string, string> = {
  SEMINAR_OFFLINE: "Seminar Offline",
  WEBINAR: "Webinar",
  WORKSHOP: "Workshop",
  BUSINESS_PRESENTATION: "Business Presentation",
  NETWORKING: "Networking Event",
  OTHER: "Event Lainnya",
};

export const EVENT_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Dipublikasikan",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const PARTICIPANT_STATUS_LABEL: Record<string, string> = {
  REGISTERED: "Terdaftar",
  ATTENDED: "Hadir",
  CANCELLED: "Batal",
};

/** Slug unik untuk event / landing page. */
export async function uniqueSlug(kind: "event" | "landing", base: string, excludeId?: number) {
  const root = slugify(base) || "halaman";
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? root : `${root}-${i + 1}`;
    const found =
      kind === "event"
        ? await prisma.event.findUnique({ where: { slug }, select: { id: true } })
        : await prisma.landingPage.findUnique({ where: { slug }, select: { id: true } });
    if (!found || found.id === excludeId) return slug;
  }
  return `${root}-${Date.now()}`;
}

/** EVENT-010: ringkasan laporan event. */
export async function eventReport(eventId: number) {
  const [registrants, attended, cancelled, sales] = await Promise.all([
    prisma.eventParticipant.count({ where: { eventId, status: { not: "CANCELLED" } } }),
    prisma.eventParticipant.count({ where: { eventId, status: "ATTENDED" } }),
    prisma.eventParticipant.count({ where: { eventId, status: "CANCELLED" } }),
    prisma.ticketSale.findMany({
      where: { ticketType: { eventId }, order: { status: "PAID" } },
      select: { quantity: true, salePrice: true, margin: true, channel: true },
    }),
  ]);
  let ticketsSold = 0, revenue = 0, margin = 0, soldAffiliate = 0, soldCentral = 0;
  for (const s of sales) {
    ticketsSold += s.quantity;
    revenue += s.quantity * s.salePrice;
    margin += s.margin;
    if (s.channel === "AFFILIATE") soldAffiliate += s.quantity;
    else soldCentral += s.quantity;
  }
  return { registrants, attended, cancelled, ticketsSold, revenue, margin, soldAffiliate, soldCentral };
}
