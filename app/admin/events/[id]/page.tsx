import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, Clock, Pencil, Ticket, Users, Wallet } from "lucide-react";
import { approvePaymentAction, rejectPaymentAction } from "@/app/admin/payments/actions";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, number, rupiah } from "@/lib/format";
import { EVENT_STATUS_LABEL, PARTICIPANT_STATUS_LABEL, eventReport } from "@/lib/services/event";
import { categoryLabels } from "@/lib/services/event-category";
import { Card, CardHeader, DescList, EmptyRow, Field, Input, LinkButton, PageHeader, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { deleteEvent, setEventStatus } from "../actions";
import { EventRegistrationLink } from "@/components/admin/EventRegistrationLink";
import { EventCheckinCard } from "@/components/admin/EventCheckinCard";
import { stokLabel } from "@/lib/ticket-stock";

export const metadata = { title: "Detail Event" };

export default async function EventDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tampil?: string }> }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const admin = await requirePage("event");
  const { id } = await params;
  const event = await prisma.event.findUnique({
    where: { id: Number(id) },
    include: {
      ticketTypes: { orderBy: { id: "asc" } },
      landingPages: { orderBy: { id: "desc" } },
          },
  });
  if (!event) notFound();
  const report = await eventReport(event.id);
  // Pendaftar yang sudah mengirim bukti transfer dan menunggu diverifikasi.
  const lihatBayar = can(admin, "payment", "view");
  const menunggu = lihatBayar
    ? await prisma.payment.findMany({
        where: { method: "MANUAL", status: "PENDING_VERIFICATION", order: { status: "PENDING_VERIFICATION", ticketType: { eventId: event.id } } },
        include: { order: { include: { affiliate: { select: { name: true } } } } },
        orderBy: { createdAt: "asc" },
      })
    : [];
  const bukaVerifikasi = lihatBayar && (await searchParams).tampil === "verifikasi";
  const canUpdate = can(admin, "event", "update");

  const statusBtn = (status: string, label: string, variant: "primary" | "secondary" | "danger" | "success" = "secondary", confirm?: string) => (
    <ActionButton action={setEventStatus} fields={{ id: event.id, status }} label={label} variant={variant} size="md" confirm={confirm} />
  );

  return (
    <>
      <PageHeader
        title={event.name}
        subtitle={<span className="inline-flex items-center gap-2">{EVENT_CATEGORY_LABEL[event.category]} · <StatusBadge status={event.status} label={EVENT_STATUS_LABEL[event.status]} /></span>}
        back={{ href: "/admin/events", label: "Daftar event" }}
        actions={
          <>
            <LinkButton href={`/admin/events/${event.id}/peserta`}><Users className="h-4 w-4" /> Data Pendaftar</LinkButton>
            {lihatBayar && (
              <LinkButton href={bukaVerifikasi ? `/admin/events/${event.id}` : `/admin/events/${event.id}?tampil=verifikasi`} variant="secondary"><Clock className="h-4 w-4" /> Belum diverifikasi ({menunggu.length})</LinkButton>
            )}
            {canUpdate && (
            <>
              <LinkButton href={`/admin/events/${event.id}/edit`} variant="secondary"><Pencil className="h-4 w-4" /> Ubah</LinkButton>
              {event.status === "DRAFT" && statusBtn("PUBLISHED", "Publikasikan", "primary", "Publikasikan event ini?")}
              {event.status === "PUBLISHED" && statusBtn("COMPLETED", "Tandai selesai", "success", "Tandai event selesai?")}
              {event.status === "PUBLISHED" && statusBtn("DRAFT", "Kembalikan ke draft")}
              {event.status !== "CANCELLED" && event.status !== "COMPLETED" && statusBtn("CANCELLED", "Batalkan", "danger", "Batalkan event ini?")}
              {event.status === "DRAFT" && can(admin, "event", "delete") && (
                <ActionButton action={deleteEvent} fields={{ id: event.id }} label="Hapus" variant="danger" size="md" confirm="Hapus event draft ini secara permanen?" />
              )}
            </>
            )}
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Peserta terdaftar" value={`${number(report.registrants)}${event.capacity ? ` / ${number(event.capacity)}` : ""}`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Hadir" value={number(report.attended)} hint={report.registrants ? `${((report.attended / report.registrants) * 100).toFixed(0)}% kehadiran` : "-"} tone="green" icon={<CalendarCheck className="h-5 w-5" />} />
        <StatCard label="Tiket terjual" value={number(report.ticketsSold)} hint={`Member ${number(report.soldAffiliate)} · Pusat ${number(report.soldCentral)}`} tone="cyan" icon={<Ticket className="h-5 w-5" />} />
        <StatCard label="Revenue tiket" value={rupiah(report.revenue)} hint={`Margin member ${rupiah(report.margin)}`} tone="violet" icon={<Wallet className="h-5 w-5" />} />
      </div>

      {bukaVerifikasi && (
        <Card className="mb-5">
          <CardHeader title={`Pembayaran belum diverifikasi (${menunggu.length})`} action={<Link href={`/admin/events/${event.id}`} className="text-xs font-semibold text-brand-600">Tutup</Link>} />
          <div className="p-5">
            <Table>
              <THead><tr><Th>Pendaftar</Th><Th>WhatsApp</Th><Th>Invoice</Th><Th>Nominal</Th><Th>Pengirim</Th><Th>Pembawa</Th><Th>Bukti dikirim</Th><Th>Bukti</Th><Th>Aksi</Th></tr></THead>
              <tbody>
                {menunggu.length === 0 && <EmptyRow colSpan={9} text="Tidak ada pembayaran yang menunggu verifikasi." />}
                {menunggu.map((p) => (
                  <tr key={p.id}>
                    <Td className="font-semibold text-ink">{p.order.customerName}</Td>
                    <Td className="whitespace-nowrap font-mono text-xs"><a href={`https://wa.me/${p.order.customerWhatsapp.replace(/\D/g, "").replace(/^0/, "62")}`} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">{p.order.customerWhatsapp}</a></Td>
                    <Td className="whitespace-nowrap"><Link href={`/admin/sales/${p.orderId}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline">{p.order.orderNo}</Link></Td>
                    <Td className="whitespace-nowrap font-semibold">{rupiah(p.amount)}</Td>
                    <Td className="whitespace-nowrap">{p.senderName ?? "-"}{p.bankName ? <span className="block text-xs text-slate-500">{p.bankName}</span> : null}</Td>
                    <Td className="whitespace-nowrap">{p.order.affiliate?.name ?? "Pusat"}</Td>
                    <Td className="whitespace-nowrap">{fmtDateTime(p.createdAt)}</Td>
                    <Td>{p.proofUrl ? <a href={p.proofUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-600 hover:underline">Lihat bukti</a> : "-"}</Td>
                    <Td>
                      {can(admin, "payment", "verify") ? (
                        <div className="flex gap-2">
                          <ActionButton action={approvePaymentAction} fields={{ id: p.id }} label="Setujui" variant="success" title="Setujui pembayaran?" confirmLabel="Ya, setujui" confirm={`Setujui pembayaran ${rupiah(p.amount)} untuk ${p.order.orderNo}?`} />
                          <ActionButton action={rejectPaymentAction} fields={{ id: p.id }} label="Tolak" variant="danger" title="Tolak bukti pembayaran?" confirmLabel="Kirim penolakan" reasonPrompt="Alasan penolakan bukti pembayaran" />
                        </div>
                      ) : "-"}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Informasi Event" />
          <div className="p-5">
            {event.bannerUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.bannerUrl} alt="Banner" className="mb-4 block h-auto max-h-[70vh] w-full rounded-md bg-slate-50 object-contain" />
            )}
            <DescList
              items={[
                ["Mulai", fmtDateTime(event.startAt)],
                ["Selesai", fmtDateTime(event.endAt)],
                ["Jenis event", event.isPaid ? `Berbayar · ${rupiah(event.price)} per peserta${event.directSale ? " · tanpa tiket member" : ""}` : "Gratis"],
                ["Lokasi / Platform", event.location ?? "-"],
                ["Kapasitas", event.capacity ? number(event.capacity) : "Tidak dibatasi"],
                ["Slug", `/${event.slug}`],
                ["Dipublikasikan", fmtDateTime(event.publishedAt)],
              ]}
            />
            {event.description && <p className="mt-4 whitespace-pre-line text-sm text-slate-600">{event.description}</p>}
          </div>
        </Card>

        <div className="space-y-5">
          <EventRegistrationLink event={event} />
          <EventCheckinCard eventId={event.id} canUpdate={canUpdate} />
          {!event.directSale && (
          <Card>
            <CardHeader title="Jenis Tiket" action={<Link href={`/admin/tickets?event=${event.id}`} className="text-xs font-semibold text-brand-600">Kelola →</Link>} />
            <div className="space-y-2 p-5">
              {event.ticketTypes.length === 0 && <p className="text-sm text-slate-400">Belum ada jenis tiket.</p>}
              {event.ticketTypes.map((t) => (
                <div key={t.id} className="rounded-md border border-slate-100 p-3 text-sm">
                  <div className="flex justify-between font-semibold text-slate-800"><span>{t.name}</span><span>{rupiah(t.normalPrice)}</span></div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Harga affiliate {rupiah(t.affiliatePrice)} · Stok {stokLabel(t.stock)} · Dialokasikan {number(t.allocated)} · Terjual pusat {number(t.soldCentral)}
                  </p>
                </div>
              ))}
            </div>
          </Card>
          )}
          <Card>
            <CardHeader title="Landing Page Terhubung" action={can(admin, "landing", "create") && <Link href={`/admin/landing-pages/new?event=${event.id}`} className="text-xs font-semibold text-brand-600">+ Buat</Link>} />
            <div className="space-y-2 p-5">
              {event.landingPages.length === 0 && <p className="text-sm text-slate-400">Belum ada landing page.</p>}
              {event.landingPages.map((lp) => (
                <Link key={lp.id} href={`/admin/landing-pages/${lp.id}`} className="flex items-center justify-between rounded-md border border-slate-100 p-3 text-sm hover:border-brand-200">
                  <span className="truncate font-medium text-slate-800">{lp.title}</span>
                  <StatusBadge status={lp.status} />
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>

    </>
  );
}
