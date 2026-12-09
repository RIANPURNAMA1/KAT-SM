import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, MapPin, Users, Wallet, Ticket, Link2, CreditCard, Clock, Hourglass, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate, fmtDateTime, number, rupiah } from "@/lib/format";
import { categoryLabels } from "@/lib/services/event-category";
import { Card, EmptyRow, Table, Td, Th, THead } from "@/components/ui";
import { CopyLink } from "../../../CopyLink";
import { centralAvailable, eventSaldo, QUOTA_STATUS_LABEL, CLAIM_STATUS_LABEL } from "@/lib/services/ticket";
import { ClaimButton } from "@/components/affiliate/EventTicketForms";
import { EventTabs } from "@/components/affiliate/EventTabs";
import { TicketCard } from "@/components/affiliate/TicketCard";
import { EventLinkForm } from "@/components/affiliate/EventLinkForm";
import { ActionButton } from "@/components/forms";
import { deleteEventLink } from "@/app/affiliate/link-actions";

export const metadata = { title: "Detail Event" };
export const dynamic = "force-dynamic";

export default async function AffiliateEventDetail({ params }: { params: Promise<{ id: string }> }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/affiliate");
  const { id } = await params;
  const event = await prisma.event.findFirst({
    where: { id: Number(id) || 0, status: "PUBLISHED" },
    include: { ticketTypes: { where: { isActive: true }, orderBy: { id: "asc" } }, _count: { select: { participants: { where: { status: { not: "CANCELLED" } } } } } },
  });
  if (!event) notFound();

  const typeIds = event.ticketTypes.map((t) => t.id);
  const [saldo, claims, quotas, sales, participants, pendingOrders, eventLinks] = await Promise.all([
    eventSaldo(aff.id, event.id),
    prisma.ticketClaim.findMany({ where: { affiliateId: aff.id, ticketQuota: { ticketType: { eventId: event.id } } }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.ticketQuota.findMany({ where: { affiliateId: aff.id, ticketTypeId: { in: typeIds } }, orderBy: { createdAt: "desc" }, include: { ticketType: { select: { name: true } }, order: { select: { orderNo: true, status: true, createdAt: true, paidAt: true, totalAmount: true, payments: { where: { method: "MANUAL" }, orderBy: { createdAt: "desc" }, take: 1, select: { status: true, rejectReason: true, createdAt: true } } } } } }),
    prisma.ticketSale.findMany({ where: { affiliateId: aff.id, ticketTypeId: { in: typeIds } }, orderBy: { createdAt: "desc" }, take: 50, include: { ticketType: { select: { name: true } } } }),
    prisma.eventParticipant.findMany({ where: { eventId: event.id, affiliateId: aff.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.order.findMany({ where: { type: "TICKET", affiliateId: aff.id, ticketTypeId: { in: typeIds }, status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] } }, orderBy: { createdAt: "desc" }, take: 50, include: { ticketType: { select: { name: true } } } }),
    prisma.eventLink.findMany({ where: { affiliateId: aff.id, eventId: event.id }, orderBy: { createdAt: "asc" } }),
  ]);
  const quotaLeft = quotas.filter((q) => q.status === "ACTIVE").reduce((s, q) => s + q.remaining, 0);
  const ticketsSold = sales.reduce((s, x) => s + x.quantity, 0);
  const margin = sales.reduce((s, x) => s + x.margin, 0);
  const ended = (event.endAt ?? event.startAt) < new Date();
  // Berbayar bila ditandai berbayar ATAU ada jenis tiket aktif yang berharga.
  const needsPurchase = event.isPaid || event.ticketTypes.some((t) => t.normalPrice > 0);
  const link = `/tiket/${event.slug}?ref=${aff.code}`;
  const pending = quotas.filter((q) => q.status === "PENDING_PAYMENT");
  const DAY = 24 * 3600 * 1000;
  const history = quotas.map((q) => {
    const o = q.order, last = o.payments[0];
    const expired = o.status === "PENDING_PAYMENT" && Date.now() > o.createdAt.getTime() + DAY;
    const title = `${q.ticketType.name} · ${number(q.quantity)} tiket`;
    const base = { id: q.id, title, invoice: o.orderNo, createdAt: o.createdAt, amount: q.unitCost * q.quantity };
    if (o.status === "PAID" || q.status === "ACTIVE" || q.status === "EXHAUSTED") {
      return { ...base, label: q.status === "EXHAUSTED" ? "Habis terjual" : "Lunas & aktif", Icon: CheckCircle2, badge: "bg-emerald-50 text-emerald-700", box: "border-emerald-200/70 bg-emerald-50/40", hint: `Dikonfirmasi admin${o.paidAt ? ` ${fmtDate(o.paidAt)}` : ""}. Sisa kuota ${number(q.remaining)} dari ${number(q.quantity)} tiket.`, cta: null as null | { label: string; primary: boolean } };
    }
    if (o.status === "PENDING_VERIFICATION") {
      return { ...base, label: "Menunggu verifikasi admin", Icon: Hourglass, badge: "bg-violet-50 text-violet-700", box: "border-violet-200 bg-violet-50/50", hint: `Bukti transfer terkirim${last ? ` ${fmtDateTime(last.createdAt)}` : ""}. Admin sedang memeriksa; kuota aktif setelah dikonfirmasi.`, cta: { label: "Lihat invoice", primary: false } };
    }
    if (expired) {
      return { ...base, label: "Kedaluwarsa", Icon: XCircle, badge: "bg-slate-100 text-slate-600", box: "border-slate-200 bg-slate-50/60", hint: "Batas waktu bayar 24 jam telah berakhir. Silakan beli tiket lagi.", cta: null };
    }
    if (o.status === "PENDING_PAYMENT") {
      const rejected = last?.status === "REJECTED";
      return { ...base, label: rejected ? "Bukti ditolak" : "Belum dibayar", Icon: rejected ? XCircle : Clock, badge: rejected ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700", box: rejected ? "border-rose-200 bg-rose-50/50" : "border-amber-200 bg-amber-50/60", hint: rejected ? `Bukti ditolak${last?.rejectReason ? `: ${last.rejectReason}` : ""}. Unggah ulang sebelum ${fmtDateTime(new Date(o.createdAt.getTime() + DAY))}.` : `Transfer lalu unggah bukti sebelum ${fmtDateTime(new Date(o.createdAt.getTime() + DAY))}.`, cta: { label: rejected ? "Unggah ulang" : "Bayar sekarang", primary: true } };
    }
    return { ...base, label: o.status === "REFUNDED" ? "Di-refund" : "Dibatalkan", Icon: XCircle, badge: "bg-slate-100 text-slate-600", box: "border-slate-200 bg-slate-50/60", hint: "Pesanan ini tidak aktif.", cta: null };
  });
  const priceLabel = needsPurchase ? `Mulai ${rupiah(Math.min(...event.ticketTypes.filter((t) => t.normalPrice > 0).map((t) => t.normalPrice).concat(event.isPaid && event.price > 0 ? [event.price] : [])))}` : "Gratis";
  const PSTAT: Record<string, [string, string]> = { REGISTERED: ["Terdaftar", "bg-emerald-50 text-emerald-700"], ATTENDED: ["Hadir", "bg-emerald-50 text-emerald-700"], CANCELLED: ["Batal", "bg-slate-100 text-slate-600"] };
  const pRows = [
    ...pendingOrders.map((o) => ({ key: `o${o.id}`, name: o.customerName, wa: o.customerWhatsapp, email: o.customerEmail, ticket: o.ticketType ? `${o.ticketType.name} × ${o.quantity}` : null, invoice: o.orderNo, status: o.status === "PENDING_VERIFICATION" ? "Menunggu verifikasi" : "Belum dibayar", tone: o.status === "PENDING_VERIFICATION" ? "bg-violet-50 text-violet-700" : "bg-amber-50 text-amber-700", at: o.createdAt })),
    ...participants.map((p) => ({ key: `p${p.id}`, name: p.name, wa: p.whatsapp, email: p.email, ticket: p.ticketCode, invoice: null as string | null, status: (PSTAT[p.status] ?? [p.status, "bg-slate-100 text-slate-600"])[0], tone: (PSTAT[p.status] ?? [p.status, "bg-slate-100 text-slate-600"])[1], at: p.createdAt })),
  ];
  const stat = (label: string, value: string, tone = "text-ink") => (
    <div className="rounded-md border border-white/80 bg-white/85 px-3 py-2.5 shadow-card"><p className="text-[11px] text-ink-500">{label}</p><p className={`mt-0.5 truncate text-lg font-bold tracking-tight ${tone}`}>{value}</p></div>
  );
  const quotaTone = (st: string) => st === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : st === "PENDING_PAYMENT" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600";

  return (
    <div className="space-y-4 sm:space-y-5">
      <Link href="/affiliate/events" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Event Mendunia</Link>

      {/* Ringkasan event */}
      <Card className="p-3 sm:p-4">
        <div className="flex gap-3 sm:gap-4">
          {event.bannerUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={event.bannerUrl} alt={event.name} className="h-20 w-20 shrink-0 rounded-md object-cover sm:h-28 sm:w-44" />}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-semibold text-brand-600">{EVENT_CATEGORY_LABEL[event.category]}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${needsPurchase ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{priceLabel}</span>
              {ended && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">Selesai</span>}
            </div>
            <h1 className="mt-1.5 text-base font-bold leading-snug tracking-tight text-slate-900 sm:text-lg">{event.name}</h1>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
              <li className="flex items-start gap-1.5"><CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> <span>{fmtDateTime(event.startAt)}{event.endAt ? ` – ${fmtDateTime(event.endAt)}` : ""} WIB</span></li>
              {event.location && <li className="flex items-start gap-1.5"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> <span>{event.location}</span></li>}
              <li className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5 shrink-0 text-slate-400" /> {number(event._count.participants)}{event.capacity > 0 ? ` / ${number(event.capacity)}` : ""} peserta terdaftar</li>
            </ul>
          </div>
        </div>
        {event.description && <p className="mt-2.5 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-slate-500">{event.description}</p>}
      </Card>

      {/* Statistik */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {stat("Peserta dari Anda", number(participants.length))}
        {stat("Tiket terjual", number(ticketsSold))}
        {stat("Sisa kuota tiket", number(quotaLeft), "text-amber-600")}
        {stat("Untung", rupiah(margin), "text-emerald-600")}
      </div>

      {/* Link promosi */}
      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Link promosi event</h2>
        <p className="mt-0.5 text-xs text-slate-500">Buat link berbeda untuk tiap platform. Pendaftar lewat link ini tercatat atas nama Anda.</p>
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200/80 bg-slate-50 p-3">
            <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-700">Link utama</p><p className="truncate font-mono text-xs text-slate-500">{link}</p></div>
            <CopyLink path={link} />
          </div>
          <EventLinkForm eventId={event.id} />
          <ul className="divide-y divide-slate-100 rounded-md border border-slate-200/80 bg-white/70">
            {eventLinks.length === 0 && <li className="px-4 py-6 text-center text-xs text-slate-500">Belum ada link promosi. Buat dengan nama platform di atas.</li>}
            {eventLinks.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-ink">{l.label}</p>
                  <p className="truncate font-mono text-[11px] text-slate-400">{`${link}&utm_source=${l.source}`}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <CopyLink path={`${link}&utm_source=${l.source}`} />
                  <ActionButton action={deleteEventLink} fields={{ id: l.id }} label="Hapus" variant="danger" title="Hapus link?" confirm={`Hapus link "${l.label}"? Link yang sudah dibagikan tetap membawa pendaftar atas nama Anda.`} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <EventTabs
        initial={pending.length > 0 ? "beli" : undefined}
        tabs={[
          { key: "beli", label: needsPurchase ? "Beli tiket" : "Tiket", badge: pending.length, node: (
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{needsPurchase ? "Beli tiket" : "Tiket"}</h2>
          {needsPurchase ? (
            <p className="mt-0.5 text-xs text-slate-500">Beli tiket dulu dengan harga khusus affiliate, lalu bagikan link Anda. Setiap pendaftar yang membeli lewat link Anda memakai tiket yang Anda beli.</p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-500">Event gratis: tidak perlu membeli tiket, cukup bagikan link promosi di bawah.</p>
          )}
        </div>

        {needsPurchase && (
          <ol className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
            {[
              [Ticket, "Pilih jumlah", "Tentukan berapa tiket"],
              [CreditCard, "Bayar", "Transfer sesuai invoice"],
              [CheckCircle2, "Kuota aktif", "Setelah admin konfirmasi"],
              [Link2, "Bagikan link", "Untung masuk saat laku"],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof Ticket;
              return (
                <li key={i} className="flex items-start gap-2 rounded-md border border-slate-200/70 bg-white/70 p-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-white">{i + 1}</span>
                  <span className="min-w-0"><b className="flex items-center gap-1 text-ink"><I className="h-3 w-3" />{t as string}</b><span className="text-ink-500">{d as string}</span></span>
                </li>
              );
            })}
          </ol>
        )}

        {event.ticketTypes.length === 0 ? (
          <Card className="p-4 text-center text-xs text-slate-500">Belum ada jenis tiket untuk event ini.</Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {event.ticketTypes.map((t) => (
              <TicketCard key={t.id} id={t.id} name={t.name} normalPrice={t.normalPrice} affiliatePrice={t.affiliatePrice} stock={centralAvailable(t)} activeQuota={quotas.filter((x) => x.ticketTypeId === t.id && x.status === "ACTIVE").reduce((a, x) => a + x.remaining, 0)} canBuy={needsPurchase && !ended} />
            ))}
          </div>
        )}

        {history.length > 0 && (
          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Riwayat pembayaran tiket</h3>
                <p className="mt-0.5 text-[11px] text-ink-500">Status setiap pembelian tiket Anda, dari pembayaran sampai diverifikasi admin.</p>
              </div>
              {pending.length > 0 && <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">{pending.length} belum selesai</span>}
            </div>
            <ul className="mt-3 space-y-2.5">
              {history.map((h) => (
                <li key={h.id} className={`rounded-md border p-3.5 ${h.box}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-ink">{h.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-500">{h.invoice} · {fmtDateTime(h.createdAt)}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${h.badge}`}><h.Icon className="h-3 w-3" />{h.label}</span>
                  </div>
                  <div className="mt-2.5 flex items-end justify-between gap-3">
                    <div className="min-w-0 text-xs text-ink-700">
                      <p className="font-bold text-ink">{rupiah(h.amount)}</p>
                      <p className="mt-0.5 leading-snug">{h.hint}</p>
                    </div>
                    {h.cta && <Link href={`/bayar/${h.invoice}`} className={`inline-flex h-9 shrink-0 items-center rounded-full px-4 text-xs font-semibold ${h.cta.primary ? "bg-primary text-white" : "border border-slate-300 bg-white text-ink-700"}`}>{h.cta.label}</Link>}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

          ) },
          { key: "peserta", label: "Peserta", badge: participants.length + pendingOrders.length, node: (
            <Card className="p-4">
              <h2 className="text-[15px] font-semibold text-slate-900">Peserta dari Anda</h2>
              <p className="mt-0.5 text-xs text-slate-500">{number(pRows.length)} peserta · termasuk pesanan yang masih menunggu pembayaran / verifikasi admin.</p>
              <Table className="mt-3">
                <THead><tr><Th>Nama</Th><Th>WhatsApp</Th><Th>Email</Th><Th>Tiket</Th><Th>Invoice</Th><Th>Status</Th><Th>Tanggal Daftar</Th></tr></THead>
                <tbody>
                  {pRows.length === 0 && <EmptyRow colSpan={7} text="Belum ada peserta." />}
                  {pRows.map((r) => (
                    <tr key={r.key}>
                      <Td className="font-semibold text-ink">{r.name}</Td>
                      <Td className="whitespace-nowrap font-mono text-xs"><a href={`https://wa.me/${r.wa.replace(/\D/g, "").replace(/^0/, "62")}`} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">{r.wa}</a></Td>
                      <Td className="whitespace-nowrap">{r.email ?? "-"}</Td>
                      <Td className="whitespace-nowrap">{r.ticket ?? "-"}</Td>
                      <Td className="whitespace-nowrap font-mono text-xs">{r.invoice ?? "-"}</Td>
                      <Td><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${r.tone}`}>{r.status}</span></Td>
                      <Td className="whitespace-nowrap">{fmtDateTime(r.at)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) },
          { key: "jual", label: "Penjualan", badge: sales.length, node: (
        <Card className="p-4">
          <h2 className="text-[15px] font-semibold text-slate-900">Penjualan tiket Anda</h2>
          <ul className="mt-2 divide-y divide-slate-100">
            {sales.length === 0 && <li className="py-6 text-center text-xs text-slate-500">Belum ada penjualan.</li>}
            {sales.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0"><p className="truncate text-[13px] font-semibold text-ink">{s.buyerName}</p><p className="text-[11px] text-ink-500">{s.ticketType.name} × {s.quantity} · {fmtDate(s.createdAt)}</p></div>
                <b className="shrink-0 text-[13px] text-emerald-600">+{rupiah(s.margin)}</b>
              </li>
            ))}
          </ul>
        </Card>
          ) },
          { key: "saldo", label: "Saldo & klaim", node: (
      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-ink-700"><Wallet className="h-5 w-5" strokeWidth={1.8} /></span>
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">Saldo event</h2>
              <p className="mt-0.5 text-xs text-slate-500">Hasil penjualan tiket lunas lewat kuota Anda. Bisa diklaim setelah event selesai.</p>
            </div>
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold tracking-tight text-ink">{rupiah(saldo.unclaimed)}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md bg-slate-50 px-2 py-2"><p className="text-[10.5px] text-ink-500">Tiket terjual</p><p className="text-sm font-bold text-ink">{number(saldo.unclaimedTickets + saldo.claimedTickets)}</p></div>
          <div className="rounded-md bg-slate-50 px-2 py-2"><p className="text-[10.5px] text-ink-500">Untung bersih</p><p className="text-sm font-bold text-emerald-600">{rupiah(saldo.unclaimedMargin)}</p></div>
          <div className="rounded-md bg-slate-50 px-2 py-2"><p className="text-[10.5px] text-ink-500">Menunggu</p><p className="text-sm font-bold text-amber-600">{rupiah(saldo.pendingAmount)}</p></div>
        </div>
        <div className="mt-3">
          <ClaimButton eventId={event.id} enabled={ended && saldo.unclaimed > 0 && saldo.pendingAmount === 0} label={ended ? (saldo.unclaimed > 0 ? "Klaim saldo" : "Tidak ada saldo untuk diklaim") : "Klaim setelah event selesai"} />
          {!ended && <p className="mt-2 text-xs text-slate-500">Klaim dibuka setelah {fmtDateTime(event.endAt ?? event.startAt)} WIB.</p>}
        </div>
        {claims.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {claims.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                <span className="text-xs text-ink-500">{fmtDate(c.createdAt)} · {number(c.salesCount)} tiket</span>
                <span className="flex items-center gap-2"><b className="text-ink">{rupiah(c.amount)}</b><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${c.status === "APPROVED" ? "bg-emerald-50 text-emerald-700" : c.status === "REJECTED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>{CLAIM_STATUS_LABEL[c.status] ?? c.status}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>
          ) },
        ]}
      />
    </div>
  );
}
