import { notFound } from "next/navigation";
import { CalendarDays, MapPin, Ticket } from "lucide-react";
import { prisma } from "@/lib/db";
import { fmtDateTime, rupiah } from "@/lib/format";
import { categoryLabels } from "@/lib/services/event-category";
import { centralAvailable, waitlistSlot } from "@/lib/services/ticket";
import { PublicShell } from "@/components/public/PublicShell";
import { Alert } from "@/components/ui";
import { fieldsOf } from "@/lib/event-form";
import { TicketCheckout } from "@/components/public/TicketCheckout";
import { normalizeAffiliateCode } from "@/lib/affiliate-code";
import { usulanKodeUnik } from "@/lib/kode-unik";
import { EventClickBeacon } from "@/components/public/EventClickBeacon";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ev = await prisma.event.findUnique({ where: { slug }, select: { name: true } });
  return { title: ev ? `Tiket ${ev.name}` : "Tiket" };
}

export default async function TicketPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ref?: string; utm_source?: string }> }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const { slug } = await params;
  const { ref, utm_source } = await searchParams;
  const event = await prisma.event.findUnique({
    where: { slug },
    include: { ticketTypes: { where: { isActive: true }, orderBy: { normalPrice: "asc" } } },
  });
  if (!event || event.status !== "PUBLISHED") notFound();
  const ended = (event.endAt ?? event.startAt) < new Date();

  // Kuota affiliate (jika datang via referral)
  const affiliate = ref ? await prisma.affiliate.findUnique({ where: { code: normalizeAffiliateCode(ref) } }) : null;
  const validAff = affiliate && affiliate.status === "APPROVED" ? affiliate : null;
  const quotas = validAff
    ? await prisma.ticketQuota.findMany({ where: { affiliateId: validAff.id, status: "ACTIVE", remaining: { gt: 0 }, ticketType: { eventId: event.id } } })
    : [];
  // Tiket member habis → tetap bisa daftar lewat link member (masuk waiting list member itu) selama masih ada slot:
  // sisa stok pusat + sisa tiket member lain yang belum terjual − antrian waiting list.
  const options = await Promise.all(event.ticketTypes.map(async (t) => {
    const q = quotas.find((x) => x.ticketTypeId === t.id);
    const viaAffiliate = !!q;
    const available = viaAffiliate ? q!.remaining : validAff && !event.directSale ? await waitlistSlot(t.id, validAff.id) : centralAvailable(t);
    return { t, viaAffiliate, available, price: viaAffiliate ? q!.unitSellPrice : t.normalPrice };
  }));
  const redirectedToCentral = !event.directSale && !!validAff && options.some((o) => !o.viaAffiliate);
  const anyAvailable = options.some((o) => o.available > 0);

  // Event gratis: tidak memakai tiket — cukup isi form pendaftaran peserta.
  const isFree = !event.isPaid;
  const freeFull = isFree && event.capacity > 0
    && (await prisma.eventParticipant.count({ where: { eventId: event.id, status: { not: "CANCELLED" } } })) >= event.capacity;
  const groupUrl = isFree
    ? event.groupUrl || (await prisma.setting.findUnique({ where: { key: "buyer_group_url" } }))?.value || ""
    : "";

  // Halaman tiket menampilkan poster; bila poster belum diunggah, pakai banner event.
  const heroImage = event.posterUrl || event.bannerUrl;

  return (
    <PublicShell hideHeader>
      {/* Catat klik link promosi member (statistik klik di halaman event member) */}
      {validAff?.code && <EventClickBeacon slug={event.slug} refCode={validAff.code} utm={typeof utm_source === "string" ? utm_source : null} />}
      <div className="space-y-5">
        {heroImage && (
          // Poster (atau banner bila poster belum diunggah) ditampilkan utuh (tidak di-crop), mengikuti rasio aslinya.
          // data-event-head: ikut disembunyikan setelah pendaftaran berhasil.
          <div data-event-head className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroImage} alt={event.name} className="mx-auto block h-auto max-h-[80vh] w-full object-contain" />
          </div>
        )}
        <div data-event-head className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm sm:gap-4 sm:p-4">
          {heroImage ? null : (
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-md bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-white sm:h-20 sm:w-20"><Ticket className="h-7 w-7 opacity-90" /></div>
          )}
          <div className="min-w-0 flex-1">
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">{EVENT_CATEGORY_LABEL[event.category]}</span>
            <h1 className="mt-1 text-base font-bold leading-snug text-slate-900 sm:text-lg">{event.name}</h1>
            <div className="mt-1 space-y-0.5 text-xs text-slate-600">
              <p className="flex items-start gap-1.5"><CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> <span>{fmtDateTime(event.startAt)} WIB{event.endAt && ` – ${fmtDateTime(event.endAt)} WIB`}</span></p>
              {event.location && <p className="flex items-start gap-1.5"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> <span>{event.location}</span></p>}
            </div>
            {event.description && <p className="mt-2 line-clamp-2 whitespace-pre-line border-t border-slate-100 pt-2 text-xs leading-relaxed text-slate-600">{event.description}</p>}
          </div>
        </div>

        {ended ? (
          <Alert tone="red">Event sudah berakhir.</Alert>
        ) : isFree ? (
          freeFull ? (
            <Alert tone="red">Maaf, kuota peserta event sudah penuh.</Alert>
          ) : (
            <TicketCheckout
              options={[]}
              fields={fieldsOf(event.formConfig)}
              refCode={validAff?.code ?? ""}
              eventName={event.name}
              via={validAff?.name}
              free={{ eventId: event.id, groupUrl, strikePrice: event.strikePrice }}
            />
          )
        ) : !anyAvailable || options.length === 0 ? (
          <Alert tone="red">{validAff && options.length > 0 ? "Slot kuota sudah penuh pada event ini." : "Tiket belum tersedia atau sudah habis."}</Alert>
        ) : (
          <TicketCheckout
            options={await Promise.all(options.map(async (o) => ({ id: o.t.id, name: o.t.name, price: o.price, strikePrice: o.t.strikePrice, available: o.available, kodeUnik: await usulanKodeUnik(o.price) })))}
            fields={fieldsOf(event.formConfig)}
            refCode={validAff?.code ?? ""}
            eventName={event.name}
            via={validAff && !redirectedToCentral ? validAff.name : undefined}
            notice={redirectedToCentral ? `Tiket ${validAff!.name} sedang habis. Pendaftaran Anda masuk waiting list dan tiket diterbitkan begitu tersedia.` : undefined}
          />
        )}
      </div>
    </PublicShell>
  );
}
