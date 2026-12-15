import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, MapPin, Users, Wallet, Ticket, Link2, CreditCard, Clock, Hourglass, XCircle, Lock, Send } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate, fmtDateTime, number, rupiah } from "@/lib/format";
import { categoryLabels } from "@/lib/services/event-category";
import { Card, EmptyRow, Table, Td, Th, THead } from "@/components/ui";
import { CopyLink } from "../../../CopyLink";
import { MEMBER_EVENT_STATUS, eventSelesai, centralAvailable, eventSaldo, poolOpenAt, poolOpenLabel, poolOverview, QUOTA_STATUS_LABEL, CLAIM_STATUS_LABEL } from "@/lib/services/ticket";
import { ClaimButton } from "@/components/affiliate/EventTicketForms";
import { payoutLabel } from "@/lib/payout";
import { EventTabs } from "@/components/affiliate/EventTabs";
import { PromoMaterialList } from "@/components/affiliate/PromoMaterialList";
import { TicketCard } from "@/components/affiliate/TicketCard";
import { EventLinkForm } from "@/components/affiliate/EventLinkForm";
import { ActionButton } from "@/components/forms";
import { deleteEventLink } from "@/app/member/link-actions";

export const metadata = { title: "Detail Event" };
export const dynamic = "force-dynamic";

export default async function AffiliateEventDetail({ params }: { params: Promise<{ id: string }> }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const { id } = await params;
  const event = await prisma.event.findFirst({
    // Event yang ditandai Selesai tetap bisa dibuka member (lihat riwayat & klaim saldo).
    where: { id: Number(id) || 0, status: { in: [...MEMBER_EVENT_STATUS] } },
    include: { ticketTypes: { where: { isActive: true }, orderBy: { id: "asc" } }, _count: { select: { participants: { where: { status: { not: "CANCELLED" } } } } } },
  });
  if (!event) notFound();

  const typeIds = event.ticketTypes.map((t) => t.id);
  const [saldo, claims, quotas, sales, participants, pendingOrders, eventLinks, waitOrders, promo, pool, bankSetting, payout] = await Promise.all([
    eventSaldo(aff.id, event.id),
    prisma.ticketClaim.findMany({ where: { affiliateId: aff.id, ticketQuota: { ticketType: { eventId: event.id } } }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.ticketQuota.findMany({ where: { affiliateId: aff.id, ticketTypeId: { in: typeIds } }, orderBy: { createdAt: "desc" }, include: { ticketType: { select: { name: true } }, order: { select: { orderNo: true, status: true, createdAt: true, paidAt: true, totalAmount: true, payments: { where: { method: "MANUAL" }, orderBy: { createdAt: "desc" }, take: 1, select: { status: true, rejectReason: true, createdAt: true } } } } } }),
    prisma.ticketSale.findMany({ where: { affiliateId: aff.id, ticketTypeId: { in: typeIds } }, orderBy: { createdAt: "desc" }, take: 50, include: { ticketType: { select: { name: true } } } }),
    prisma.eventParticipant.findMany({ where: { eventId: event.id, affiliateId: aff.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.order.findMany({ where: { type: "TICKET", affiliateId: aff.id, ticketTypeId: { in: typeIds }, status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] } }, orderBy: { createdAt: "desc" }, take: 50, include: { ticketType: { select: { name: true } } } }),
    prisma.eventLink.findMany({ where: { affiliateId: aff.id, eventId: event.id }, orderBy: { createdAt: "asc" } }),
    // Waiting list: pembeli lewat link affiliate ini yang kuotanya tidak cukup, sehingga dialihkan ke stok pusat.
    prisma.order.findMany({
      where: { type: "TICKET", waitlistAffiliateId: aff.id, ticketTypeId: { in: typeIds }, ticketQuotaId: null, status: { notIn: ["CANCELLED", "FAILED"] } },
      orderBy: { createdAt: "desc" }, take: 200,
      select: { id: true, orderNo: true, customerName: true, customerWhatsapp: true, customerEmail: true, quantity: true, status: true, createdAt: true, ticketType: { select: { name: true } } },
    }),
    // Amunisi promosi khusus event ini
    prisma.promoMaterial.findMany({ where: { isActive: true, eventId: event.id }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    // Sisa tiket affiliate lain + waiting list milik sendiri per jenis tiket
    poolOverview(aff.id, event.id),
    prisma.setting.findUnique({ where: { key: "content_bank_telegram_url" } }),
    prisma.affiliate.findUnique({ where: { id: aff.id }, select: { payoutType: true, payoutProvider: true, payoutAccount: true, payoutName: true } }),
  ]);
  // Bank Konten: link Telegram dari Pengaturan (sama dengan tombol Bank Konten di Tools Marketing).
  const bankUrl = bankSetting?.value && /^https?:\/\//i.test(bankSetting.value) ? bankSetting.value : null;
  const quotaLeft = quotas.filter((q) => q.status === "ACTIVE").reduce((s, q) => s + q.remaining, 0);
  const waitPeople = new Set(waitOrders.map((o) => o.customerWhatsapp)).size;
  const ended = eventSelesai(event);
  const poolOpen = poolOpenAt(event) <= new Date();
  // Berbayar bila ditandai berbayar ATAU ada jenis tiket aktif yang berharga.
  // Link promosi tetap terbuka untuk member yang PERNAH punya kuota terkonfirmasi (aktif, habis, atau kedaluwarsa)
  // atau pernah menjual tiket di event ini. Saat kuota tidak cukup, pembeli lewat link masuk waiting list member ini
  // (lihat createTicketOrder), lalu member bisa membeli sisa tiket member lain di tab "Sisa tiket".
  const hasQuota = quotas.some((q) => q.status === "ACTIVE" || q.status === "EXHAUSTED" || q.status === "EXPIRED") || sales.length > 0 || participants.length > 0;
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
  const stat = (label: string, value: string, tone = "text-ink", hint?: string) => (
    <div className="rounded-md border border-white/80 bg-white/85 px-3 py-2.5 shadow-card">
      {label && <p className="text-[11px] text-ink-500">{label}</p>}
      <p className={`${label ? "mt-0.5 " : "py-1.5 "}truncate text-lg font-bold tracking-tight ${tone}`}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-[10.5px] text-ink-400">{hint}</p>}
    </div>
  );
  const quotaTone = (st: string) => st === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : st === "PENDING_PAYMENT" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600";

  return (
    <div className="space-y-4 sm:space-y-5">
      <Link href="/member/events" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Event Mendunia</Link>

      {/* Ringkasan event: banner utuh (tinggi mengikuti rasio asli, tidak dipotong) + info.
          Mobile: banner di atas; desktop: banner di kiri, info di kanan. */}
      <Card className="overflow-hidden p-2 sm:p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
          <div className="relative shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-72">
            {event.bannerUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={event.bannerUrl} alt={event.name} className="block h-auto w-full" />
            ) : (
              <div className="grid aspect-[16/9] w-full place-items-center bg-gradient-to-br from-brand-50 via-sky-50 to-cyan-100">
                <CalendarDays className="h-8 w-8 text-brand-600" strokeWidth={1.6} />
              </div>
            )}
            <span className="absolute left-2 top-2 grid min-w-[44px] place-content-center rounded-lg bg-white/95 px-2 py-1 text-center leading-none text-primary shadow-card">
              <b className="text-[17px] font-extrabold">{event.startAt.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric" })}</b>
              <span className="mt-0.5 text-[9.5px] font-semibold uppercase">{event.startAt.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", month: "short" })}</span>
            </span>
          </div>
          <div className="min-w-0 flex-1 px-1.5 pb-1.5 sm:px-0 sm:py-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-semibold text-brand-600">{EVENT_CATEGORY_LABEL[event.category]}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${needsPurchase ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{priceLabel}</span>
              {ended && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">Selesai</span>}
            </div>
            <h1 className="mt-2 text-[17px] font-bold leading-snug tracking-tight text-slate-900 sm:text-xl">{event.name}</h1>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600 sm:text-[13px]">
              <li className="flex items-start gap-2"><CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> <span>{fmtDateTime(event.startAt)}{event.endAt ? ` – ${fmtDateTime(event.endAt)}` : ""} WIB</span></li>
              {event.location && <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> <span>{event.location}</span></li>}
              <li className="flex items-center gap-2"><Users className="h-3.5 w-3.5 shrink-0 text-primary" /> {number(event._count.participants)}{event.capacity > 0 ? ` / ${number(event.capacity)}` : ""} peserta terdaftar</li>
            </ul>
            {event.description && <p className="mt-3 line-clamp-3 whitespace-pre-line border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-500">{event.description}</p>}
          </div>
        </div>
      </Card>

      {ended && (
        <Card className="flex items-start gap-3 border-emerald-100 bg-emerald-50/70 p-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div className="text-sm">
            <p className="font-semibold text-slate-900">Event ini sudah selesai</p>
            <p className="mt-0.5 text-xs text-slate-600">
              Penjualan tiket sudah ditutup.{" "}
              {saldo.unclaimed > 0
                ? <>Saldo Anda <b className="text-emerald-700">{rupiah(saldo.unclaimed)}</b> sudah bisa diklaim di tab <b>Saldo &amp; klaim</b>.</>
                : saldo.pendingAmount > 0
                  ? <>Klaim saldo <b>{rupiah(saldo.pendingAmount)}</b> sedang diproses admin.</>
                  : "Tidak ada saldo yang perlu diklaim."}
            </p>
          </div>
        </Card>
      )}

      {/* Statistik */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {stat("Peserta dari Anda", number(participants.length))}
        {stat(
          "Saldo penjualan tiket",
          rupiah(saldo.unclaimed),
          "text-emerald-600",
          saldo.pendingAmount > 0 ? `${rupiah(saldo.pendingAmount)} sedang diklaim` : ended ? (saldo.unclaimed > 0 ? "Siap diklaim" : "Belum ada saldo") : "Bisa diklaim setelah event selesai",
        )}
        {stat("Sisa kuota tiket", number(quotaLeft), "text-amber-600")}
        {stat("Waiting list", `${number(waitPeople)} orang`, waitPeople > 0 ? "text-primary" : "text-ink")}
      </div>

      {/* Link promosi */}
      {/* Link promosi: event berbayar baru terbuka setelah affiliate punya kuota tiket aktif */}
      {needsPurchase && !hasQuota ? (
        <Card className="p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-50 text-amber-600"><Lock className="h-4 w-4" /></span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-slate-900">Link promosi event</h2>
              <p className="mt-0.5 text-xs text-slate-500">Beli tiket dulu, lalu bagikan link Anda. Setiap pendaftar yang membeli lewat link Anda memakai tiket yang Anda beli.</p>
              <p className="mt-2 text-[11px] text-ink-500">Link promosi terbuka setelah pembelian tiket Anda dikonfirmasi admin.</p>
            </div>
          </div>
        </Card>
      ) : (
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
        )}

      <EventTabs
        initial={pending.length > 0 ? "beli" : ended && saldo.unclaimed > 0 ? "saldo" : undefined}
        tabs={[
          { key: "beli", label: needsPurchase ? "Beli tiket" : "Tiket", badge: pending.length, node: (
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{needsPurchase ? "Beli tiket" : "Tiket"}</h2>
          {needsPurchase ? (
            <p className="mt-0.5 text-xs text-slate-500">Beli tiket dulu, lalu bagikan link Anda. Setiap pendaftar yang membeli lewat link Anda memakai tiket yang Anda beli.</p>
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
          ...(needsPurchase ? [{ key: "sisa", label: "Sisa tiket", badge: pool.reduce((a, t) => a + t.pool, 0), node: (
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Sisa tiket belum terjual</h2>
          </div>
          <ol className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-3">
            {[
              ["Pilih jumlah", "Maksimal sebanyak waiting list Anda"],
              ["Bayar & konfirmasi", "Transfer sesuai invoice, lalu admin konfirmasi"],
              ["Tiket diambil acak", "Pembeli waiting list Anda otomatis masuk ke tiket ini"],
            ].map(([t, d], i) => (
              <li key={i} className="flex items-start gap-2 rounded-md border border-slate-200/70 bg-white/70 p-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-white">{i + 1}</span>
                <span><b className="block text-slate-900">{t}</b><span className="text-slate-500">{d}</span></span>
              </li>
            ))}
          </ol>
          {pool.length === 0 && <Card className="p-4 text-center text-xs text-slate-500">Belum ada jenis tiket aktif.</Card>}
          <div className="grid gap-3 md:grid-cols-2">
            {pool.map((t) => {
              const reason = ended ? "Event sudah berakhir." : !poolOpen ? `Pembelian sisa tiket dibuka ${poolOpenLabel(event)}.` : t.pool <= 0 ? "Belum ada sisa tiket dari member lain." : "Anda belum punya pembeli di waiting list untuk tiket ini.";
              return <TicketCard key={t.id} id={t.id} name={t.name} normalPrice={t.normalPrice} affiliatePrice={t.price} stock={t.pool} activeQuota={0} canBuy={!ended} pool={{ backlog: t.backlog, max: ended || !poolOpen ? 0 : t.max, reason }} />;
            })}
          </div>
        </section>
          ) }] : []),
          { key: "waiting", label: "Waiting list", badge: waitOrders.length, node: (
            <Card className="p-4">
              <h2 className="text-[15px] font-semibold text-slate-900">Waiting list</h2>
              <p className="mt-0.5 text-xs text-slate-500">{number(waitPeople)} orang · pendaftar lewat link Anda yang belum kebagian tiket Anda. Beli tiket dari tab Sisa tiket agar mereka resmi masuk ke tiket Anda.</p>
              <Table className="mt-3">
                <THead><tr><Th>Nama</Th><Th>WhatsApp</Th><Th>Email</Th><Th>Tiket</Th><Th>Jumlah</Th><Th>Invoice</Th><Th>Status</Th><Th>Tanggal Daftar</Th></tr></THead>
                <tbody>
                  {waitOrders.length === 0 && <EmptyRow colSpan={8} text="Belum ada pendaftar di waiting list." />}
                  {waitOrders.map((o) => {
                    const st = o.status === "PAID" ? ["Sudah bayar", "bg-emerald-50 text-emerald-700"] : o.status === "PENDING_VERIFICATION" ? ["Menunggu verifikasi", "bg-violet-50 text-violet-700"] : ["Belum bayar", "bg-amber-50 text-amber-700"];
                    return (
                      <tr key={o.id}>
                        <Td className="font-semibold text-ink">{o.customerName}</Td>
                        <Td className="whitespace-nowrap font-mono text-xs"><a href={`https://wa.me/${o.customerWhatsapp.replace(/\D/g, "").replace(/^0/, "62")}`} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">{o.customerWhatsapp}</a></Td>
                        <Td className="whitespace-nowrap">{o.customerEmail ?? "-"}</Td>
                        <Td className="whitespace-nowrap">{o.ticketType?.name ?? "-"}</Td>
                        <Td className="whitespace-nowrap">{number(o.quantity)} tiket</Td>
                        <Td className="whitespace-nowrap font-mono text-xs">{o.orderNo}</Td>
                        <Td><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${st[1]}`}>{st[0]}</span></Td>
                        <Td className="whitespace-nowrap">{fmtDateTime(o.createdAt)}</Td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </Card>
          ) },
          { key: "amunisi", label: "Amunisi", badge: promo.length, node: (
          <div className="space-y-3">
            {promo.length === 0 ? (
              <Card className="p-4 text-center text-xs text-slate-500">Belum ada amunisi promosi untuk event ini.</Card>
            ) : (<>
              <p className="text-xs text-slate-500">Video dan poster siap pakai untuk mempromosikan event ini, lengkap dengan caption yang bisa langsung disalin.</p>
              <PromoMaterialList rows={promo} />
            </>)}
            {bankUrl && (
              <Card className="flex flex-col gap-3 border-sky-100 bg-sky-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Butuh kualitas terbaik?</p>
                  <p className="mt-0.5 text-xs text-slate-600">Poster &amp; video di sini versi ringan supaya cepat dibuka. File aslinya dengan kualitas HD tersedia di Bank Konten Telegram — cocok untuk diposting ulang biar hasilnya tetap tajam.</p>
                </div>
                <a href={bankUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-500"><Send className="h-4 w-4" /> Buka Bank Konten</a>
              </Card>
            )}
          </div>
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
        <div className="mt-4 flex items-end justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-[11px] text-ink-500">Saldo tersedia</p>
            <p className="mt-0.5 truncate text-3xl font-bold leading-tight tracking-tight text-ink">{rupiah(saldo.unclaimed)}</p>
          </div>
          <div className="shrink-0 rounded-xl bg-white px-3 py-2 text-center shadow-sm">
            <p className="text-lg font-bold leading-none text-ink">{number(saldo.unclaimedTickets + saldo.claimedTickets)}</p>
            <p className="mt-1 text-[10.5px] text-ink-500">tiket terjual</p>
          </div>
        </div>
        <div className="mt-3.5">
          <ClaimButton
            eventId={event.id}
            enabled={ended && saldo.unclaimed > 0 && saldo.pendingAmount === 0}
            label={ended ? (saldo.unclaimed > 0 ? "Klaim saldo" : "Tidak ada saldo untuk diklaim") : "Klaim setelah event selesai"}
            amount={rupiah(saldo.unclaimed)}
            saved={payout?.payoutAccount ? { type: payout.payoutType === "EWALLET" ? "EWALLET" : "BANK", provider: payout.payoutProvider ?? "", account: payout.payoutAccount, name: payout.payoutName ?? "" } : null}
          />
          {!ended && <p className="mt-2 text-xs text-slate-500">Klaim dibuka setelah {fmtDateTime(event.endAt ?? event.startAt)} WIB.</p>}
        </div>
        {claims.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {claims.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0 text-xs text-ink-500">
                  {fmtDate(c.createdAt)} · {number(c.salesCount)} tiket
                  {c.payoutAccount && <span className="block truncate text-[11px] text-ink-400">ke {payoutLabel(c)}</span>}
                </span>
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
