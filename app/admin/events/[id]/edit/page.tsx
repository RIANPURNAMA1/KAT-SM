import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { EventForm } from "../../EventForm";

export const metadata = { title: "Ubah Event" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("event", "update");
  const { id } = await params;
  const event = await prisma.event.findUnique({ where: { id: Number(id) }, include: { ticketTypes: { where: { isActive: true }, orderBy: { id: "asc" } } } });
  if (!event) notFound();
  const tickets = event.ticketTypes.map((t) => ({ id: t.id, name: t.name, normalPrice: t.normalPrice, strikePrice: t.strikePrice, affiliatePrice: t.affiliatePrice, stock: t.stock, locked: t.allocated + t.soldCentral }));
  return (
    <>
      <PageHeader title="Ubah Event" subtitle={event.name} back={{ href: `/admin/events/${event.id}`, label: "Detail event" }} />
      {/* Tanpa tiket: satu jenis tiket tersembunyi hanya dipakai untuk harga. */}
      <EventForm event={event} tickets={event.directSale ? [] : tickets} direct={event.directSale ? { price: event.price, strikePrice: tickets[0]?.strikePrice ?? null } : null} />
    </>
  );
}
