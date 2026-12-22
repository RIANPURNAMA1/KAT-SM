import Link from "next/link";
import { CalendarDays, Eye, Pencil, Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, number, rupiah } from "@/lib/format";
import { EVENT_STATUS_LABEL } from "@/lib/services/event";
import { categoryLabels } from "@/lib/services/event-category";
import { Card, EmptyRow, LinkButton, PageHeader, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, sp1, type SP } from "@/components/list";
import { ActionButton, CopyButton } from "@/components/forms";
import { centralRegistrationUrl, registrationLinkState } from "@/components/admin/EventRegistrationLink";
import { setEventStatus } from "./actions";
import { UpcomingEventsCheck } from "@/components/admin/UpcomingEventsCheck";
import { requestBaseUrl } from "@/lib/app-url";

export const metadata = { title: "Event" };

export default async function EventsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const admin = await requirePage("event");
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const q = sp1(sp, "q");
  const where: Prisma.EventWhereInput = {
    ...(q ? { OR: [{ name: { contains: q } }, { location: { contains: q } }] } : {}),
    ...(sp1(sp, "category") ? { category: sp1(sp, "category") as never } : {}),
    ...(sp1(sp, "status") ? { status: sp1(sp, "status") as never } : {}),
  };
  const now = new Date();
  const base = await requestBaseUrl();
  const pendingProposals = await prisma.eventProposal.count({ where: { status: "PENDING" } });
  const [rows, total, active, upcoming, participants] = await Promise.all([
    prisma.event.findMany({
      where, skip, take, orderBy: { startAt: "desc" },
      include: { _count: { select: { participants: { where: { status: { not: "CANCELLED" } } }, ticketTypes: true } } },
    }),
    prisma.event.count({ where }),
    prisma.event.count({ where: { status: "PUBLISHED" } }),
    prisma.event.count({ where: { status: "PUBLISHED", startAt: { gte: now } } }),
    prisma.eventParticipant.count({ where: { status: { not: "CANCELLED" } } }),
  ]);

  return (
    <>
      <PageHeader
        title="Event Management"
        subtitle="Kelola seminar, webinar, workshop, dan event lainnya."
        actions={
          <>
            <UpcomingEventsCheck />
            <span className="group relative inline-flex">
              <LinkButton href="/admin/events/pengajuan" variant="secondary" aria-label={pendingProposals > 0 ? `Pengajuan Event, ${pendingProposals} menunggu konfirmasi` : "Pengajuan Event"}>Pengajuan Event</LinkButton>
              {pendingProposals > 0 && (
                <>
                  <span aria-hidden className="pointer-events-none absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">{pendingProposals > 99 ? "99+" : pendingProposals}</span>
                  <span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">{number(pendingProposals)} pengajuan event menunggu konfirmasi</span>
                </>
              )}
            </span>
            <LinkButton href="/admin/events/kategori" variant="secondary">Kategori</LinkButton>
            {can(admin, "event", "create") && <LinkButton href="/admin/events/new"><Plus className="h-4 w-4" /> Buat Event</LinkButton>}
          </>
        }
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard label="Event aktif (dipublikasikan)" value={number(active)} icon={<CalendarDays className="h-5 w-5" />} />
        <StatCard label="Event akan datang" value={number(upcoming)} tone="cyan" icon={<CalendarDays className="h-5 w-5" />} />
        <StatCard label="Total peserta terdaftar" value={number(participants)} tone="green" icon={<CalendarDays className="h-5 w-5" />} />
      </div>
      <Card>
        <FilterBar sp={sp} placeholder="Cari nama event / lokasi...">
          <FilterSelect name="category" sp={sp} options={Object.entries(EVENT_CATEGORY_LABEL)} all="Semua kategori" />
          <FilterSelect name="status" sp={sp} options={Object.entries(EVENT_STATUS_LABEL)} all="Semua status" />
        </FilterBar>
        <Table>
          <THead>
            <tr><Th>Event</Th><Th>Kategori</Th><Th>Jadwal</Th><Th>Harga</Th><Th>Lokasi</Th><Th>Peserta</Th><Th>Status</Th><Th className="text-right">Aksi</Th></tr>
          </THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={8} text="Belum ada event." />}
            {rows.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50/60">
                <Td>
                  <Link href={`/admin/events/${e.id}`} className="font-semibold text-slate-900 hover:text-brand-600">{e.name}</Link>
                  <p className="text-xs text-slate-400">/{e.slug}</p>
                </Td>
                <Td>{EVENT_CATEGORY_LABEL[e.category]}</Td>
                <Td className="whitespace-nowrap">{fmtDateTime(e.startAt)}</Td>
                <Td className="whitespace-nowrap">{e.isPaid ? rupiah(e.price) : <span className="font-medium text-emerald-600">Gratis</span>}</Td>
                <Td>{e.location ?? "-"}</Td>
                <Td>{number(e._count.participants)}{e.capacity > 0 && <span className="text-slate-400"> / {number(e.capacity)}</span>}</Td>
                <Td><StatusBadge status={e.status} label={EVENT_STATUS_LABEL[e.status]} /></Td>
                <Td>
                  <div className="flex items-center justify-end gap-1.5">
                    {can(admin, "event", "update") && e.status === "DRAFT" && (
                      <ActionButton action={setEventStatus} fields={{ id: e.id, status: "PUBLISHED" }} label="Publikasikan" variant="success" confirm={`Publikasikan "${e.name}"? Event akan tampil untuk umum dan member.`} confirmLabel="Publikasikan" />
                    )}
                    {can(admin, "event", "update") && e.status === "PUBLISHED" && (
                      <ActionButton action={setEventStatus} fields={{ id: e.id, status: "DRAFT" }} label="Jadikan Draft" confirm={`Jadikan "${e.name}" draft? Event disembunyikan dari umum dan member.`} confirmLabel="Jadikan Draft" />
                    )}
                    {registrationLinkState(e).open && <CopyButton text={centralRegistrationUrl(e.slug, base)} label="Salin Link" />}
                    <LinkButton href={`/admin/events/${e.id}`} variant="secondary" size="sm"><Eye className="h-3.5 w-3.5" /> Detail</LinkButton>
                    {can(admin, "event", "update") && <LinkButton href={`/admin/events/${e.id}/edit`} variant="secondary" size="sm"><Pencil className="h-3.5 w-3.5" /> Ubah</LinkButton>}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/events" />
      </Card>
    </>
  );
}
