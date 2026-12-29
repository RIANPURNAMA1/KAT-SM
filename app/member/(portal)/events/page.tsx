import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, CalendarPlus, Clock, MapPin, Ticket, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate, fmtDateTime, number, rupiah } from "@/lib/format";
import { categoryLabels, listEventCategories } from "@/lib/services/event-category";
import { eventDibantu } from "@/lib/services/event-proposer";
import { Panel } from "@/components/affiliate/Panel";
import { EventFilters } from "@/components/affiliate/EventFilters";
import { intlLocale } from "@/i18n/config";
import { btnClass } from "@/components/ui";
import { EventProposalHistory, type ProposalHistoryItem, type ProposalStep } from "@/components/affiliate/EventProposalHistory";

export async function generateMetadata() {
  const t = await getTranslations("events");
  return { title: t("list.metaTitle") };
}
export const dynamic = "force-dynamic";

type Ev = Awaited<ReturnType<typeof load>>[number];
type T = Awaited<ReturnType<typeof getTranslations>>;

/** Event cocok jika namanya/lokasinya memuat kata kunci dan (bila dipilih) kategorinya sama. */
const load = ({ q, cat }: { q: string; cat: string }) => prisma.event.findMany({
  where: {
    status: { in: ["PUBLISHED", "COMPLETED"] },
    ...(cat ? { category: cat } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { location: { contains: q } }] } : {}),
  },
  orderBy: { startAt: "asc" },
  include: { ticketTypes: { where: { isActive: true }, select: { normalPrice: true } }, _count: { select: { participants: { where: { status: { not: "CANCELLED" } } } } } },
});

const WIB = "Asia/Jakarta";
const dayOf = (d: Date, loc: string) => d.toLocaleDateString(intlLocale(loc), { timeZone: WIB, day: "numeric" });
const monOf = (d: Date, loc: string) => d.toLocaleDateString(intlLocale(loc), { timeZone: WIB, month: "short" });
const timeOf = (d: Date, loc: string) => `${d.toLocaleTimeString(intlLocale(loc), { timeZone: WIB, hour: "2-digit", minute: "2-digit" }).replace(":", ".")} WIB`;

/** Riwayat pengajuan event member: tiga tahap (terkirim → konfirmasi admin → tayang). */
async function proposalHistory(affiliateId: number, t: T, loc: string): Promise<ProposalHistoryItem[]> {
  const rows = await prisma.eventProposal.findMany({ where: { affiliateId }, orderBy: { createdAt: "desc" }, take: 20, include: { event: { select: { status: true } } } });
  return rows.map((p) => {
    const review: ProposalStep = p.status === "APPROVED"
      ? { key: "review", state: "done", text: t("history.approved", { date: fmtDateTime(p.reviewedAt, loc) }) }
      : p.status === "REJECTED"
        ? { key: "review", state: "failed", text: t("history.rejected", { note: p.reviewNote ?? "-" }) }
        : { key: "review", state: "current", text: p.status === "ON_HOLD" ? t("history.held", { note: p.reviewNote ?? "-" }) : t("history.waiting") };
    const ev = p.event?.status;
    const publish: ProposalStep = p.status !== "APPROVED"
      ? { key: "publish", state: "todo", text: t(p.status === "REJECTED" ? "history.notContinued" : "history.afterApproval") }
      : ev === "PUBLISHED" || ev === "COMPLETED"
        ? { key: "publish", state: "done", text: t(ev === "COMPLETED" ? "history.completed" : "history.published") }
        : ev === "DRAFT"
          ? { key: "publish", state: "current", text: t("history.draft") }
          : { key: "publish", state: "failed", text: t("history.cancelled") };
    return {
      id: p.id, name: p.name, schedule: fmtDateTime(p.startAt, loc), eventId: p.status === "APPROVED" ? p.eventId : null,
      steps: [{ key: "sent", state: "done", text: fmtDateTime(p.createdAt, loc) }, review, publish],
    };
  });
}

/** Kartu event: seluruh kartu adalah tautan ke detail event. Isi lengkap (tanggal, jam, lokasi, harga, peserta) tampil di semua ukuran layar. */
function EventCard({ e, past, cat, t, loc }: { e: Ev; past?: boolean; cat: Record<string, string>; t: T; loc: string }) {
  const prices = e.ticketTypes.filter((x) => x.normalPrice > 0).map((x) => x.normalPrice);
  const priceLabel = e.isPaid ? t("list.paidPrice", { price: rupiah(e.price) }) : prices.length ? t("list.paidFrom", { price: rupiah(Math.min(...prices)) }) : t("free");
  const sameDay = e.endAt && dayOf(e.endAt, loc) === dayOf(e.startAt, loc) && monOf(e.endAt, loc) === monOf(e.startAt, loc);
  return (
    <Link href={`/member/events/${e.id}`} aria-label={t("list.viewDetailAria", { name: e.name })} className="group block h-full active:scale-[.99]">
      <Panel className={`card-edge shine-edge relative flex h-full flex-col overflow-hidden transition group-hover:shadow-soft ${past ? "opacity-75" : ""}`}>
        <div className="relative">
          {e.bannerUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={e.bannerUrl} alt="" className="aspect-[16/9] w-full object-cover" />
          ) : (
            <div className="relative grid aspect-[16/9] w-full place-items-center overflow-hidden bg-gradient-to-br from-brand-50 via-sky-50 to-cyan-100">
              <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/50" />
              <span className="absolute -bottom-8 -left-4 h-20 w-20 rounded-full bg-brand-100/60" />
              <span className="relative grid h-12 w-12 place-items-center rounded-full border border-white/80 bg-white/80 text-brand-600 shadow-card sm:h-14 sm:w-14">
                <CalendarDays className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.6} />
              </span>
            </div>
          )}
          <span className="absolute right-2 top-2 grid h-10 w-10 place-content-center rounded-full bg-white text-center leading-none text-primary shadow-card">
            <b className="text-[13px] font-extrabold">{dayOf(e.startAt, loc)}</b>
            <span className="text-[8px] font-semibold uppercase">{monOf(e.startAt, loc)}</span>
          </span>
          {past && <span className="absolute left-2 top-2 rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-semibold text-white">{t("ended")}</span>}
        </div>
        <div className="flex flex-1 flex-col p-3 sm:p-4">
          <span className="w-fit rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-600 sm:text-[11px]">{cat[e.category] ?? e.category}</span>
          <h3 className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900 group-hover:text-brand-600 sm:text-[15px]">{e.name}</h3>
          <ul className="mt-2 space-y-1 text-[11px] text-slate-600 sm:text-xs">
            <li className="flex items-start gap-1.5"><Clock className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="min-w-0">{timeOf(e.startAt, loc)}{e.endAt ? (sameDay ? ` – ${timeOf(e.endAt, loc)}` : t("list.until", { date: fmtDate(e.endAt, loc) })) : ""}</span></li>
            {e.location && <li className="flex items-start gap-1.5"><MapPin className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="line-clamp-2 min-w-0">{e.location}</span></li>}
            <li className="hidden items-center gap-1.5 sm:flex"><Ticket className="h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="font-semibold text-slate-800">{priceLabel}</span></li>
            <li className="hidden items-center gap-1.5 sm:flex"><Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />{t("list.participants", { count: `${number(e._count.participants, loc)}${e.capacity > 0 ? ` / ${number(e.capacity, loc)}` : ""}` })}</li>
          </ul>
          {e.description && <p className="mt-2.5 hidden line-clamp-3 whitespace-pre-line text-xs text-slate-500 sm:block">{e.description}</p>}
          <span className="mt-auto inline-flex items-center pt-3 text-[11px] font-semibold text-brand-600 group-hover:underline sm:text-xs">{t("list.viewDetail")}</span>
        </div>
      </Panel>
    </Link>
  );
}

/** Kartu event mobile (grid 2 kolom): poster utuh mengikuti rasio aslinya, tanggal di pojok kiri atas. */
function EventTile({ e, past, cat, t, loc }: { e: Ev; past?: boolean; cat: Record<string, string>; t: T; loc: string }) {
  const prices = e.ticketTypes.filter((x) => x.normalPrice > 0).map((x) => x.normalPrice);
  const isFree = !e.isPaid && !prices.length;
  const priceLabel = e.isPaid ? rupiah(e.price) : prices.length ? t("list.from", { price: rupiah(Math.min(...prices)) }) : t("free");
  return (
    <Link href={`/member/events/${e.id}`} aria-label={t("list.viewDetailAria", { name: e.name })} className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-card transition active:scale-[.98] ${past ? "opacity-70" : ""}`}>
      <div className="relative overflow-hidden rounded-xl bg-slate-100">
        {e.bannerUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={e.bannerUrl} alt={e.name} className="block h-auto w-full" />
        ) : (
          <div className="grid aspect-[5/4] w-full place-items-center bg-gradient-to-br from-brand-50 via-sky-50 to-cyan-100">
            <CalendarDays className="h-7 w-7 text-brand-600" strokeWidth={1.6} />
          </div>
        )}
        <span className={`absolute left-1.5 top-1.5 rounded-lg px-2 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_10px_-4px_rgba(23,137,209,.8)] ${past ? "bg-slate-500" : "bg-primary"}`}>
          {dayOf(e.startAt, loc)} {monOf(e.startAt, loc)}
        </span>
        {past && <span className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-semibold text-white">{t("ended")}</span>}
      </div>
      <div className="flex flex-1 flex-col px-1 pb-1 pt-2">
        <p className="truncate text-[10.5px] font-semibold text-primary">{cat[e.category] ?? e.category}</p>
        <p className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900">{e.name}</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500"><Clock className="h-3 w-3 shrink-0" />{timeOf(e.startAt, loc)}</p>
        {e.location && <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{e.location}</span></p>}
        <p className="mt-auto flex items-center gap-2 pt-2 text-[11px] text-slate-500">
          <span className={`rounded-md px-1.5 py-px font-semibold ${isFree ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>{priceLabel}</span>
          <span className="inline-flex items-center gap-1"><Users className="h-3 w-3 text-slate-400" />{number(e._count.participants, loc)}{e.capacity > 0 ? `/${number(e.capacity, loc)}` : ""}</span>
        </p>
      </div>
    </Link>
  );
}

// Mobile: grid 2 kolom, kartu rata atas (tinggi poster bisa berbeda karena tidak dipotong).
const group = "grid grid-cols-2 items-start gap-3 lg:hidden";

export default async function AffiliateEventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const t = await getTranslations("events");
  const tp = await getTranslations("panitia");
  const loc = await getLocale();
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };
  const q = one("q").slice(0, 100);
  const categories = (await listEventCategories({ activeOnly: true })).map((c) => ({ key: c.key, label: c.label }));
  const cat = categories.some((c) => c.key === one("kategori")) ? one("kategori") : "";
  const filtered = !!(q || cat);
  const [events, history, helping] = await Promise.all([load({ q, cat }), proposalHistory(aff.id, tp, loc), eventDibantu(aff.id)]);
  const now = new Date();
  // Event yang ditandai Selesai oleh admin masuk "sudah lewat" walau tanggalnya belum tiba.
  const selesai = (e: Ev) => e.status === "COMPLETED" || (e.endAt ?? e.startAt) < now;
  const upcoming = events.filter((e) => !selesai(e));
  const past = events.filter(selesai).reverse();

  return (
    <div className="space-y-6 max-lg:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 max-lg:text-[22px]">{t("list.title")}</h1>
          <p className="text-sm text-slate-500 max-lg:mt-1 max-lg:text-[12.5px] max-lg:leading-relaxed">{t("list.subtitle")}</p>
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <Link href="/member/events/pengajuan" className={btnClass("primary", "md", "max-sm:flex-1")}><CalendarPlus className="h-4 w-4" /> {tp("title")}</Link>
          {history.length > 0 && <EventProposalHistory items={history} />}
        </div>
      </div>
      {helping.map((e) => (
        <Panel key={e.id} className="flex flex-col gap-3 border-sky-100 bg-sky-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs text-slate-600">{tp("participants.helping")}</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">{e.name}</p>
            <p className="mt-0.5 text-xs text-slate-500">{fmtDateTime(e.startAt, loc)}{e.location ? ` · ${e.location}` : ""}</p>
          </div>
          <Link href={`/member/events/${e.id}/peserta`} className={btnClass("primary", "md", "shrink-0")}><Users className="h-4 w-4" /> {tp("history.seeParticipants")}</Link>
        </Panel>
      ))}
      <EventFilters q={q} cat={cat} categories={categories} />
      {filtered && <p className="-mt-3 pl-1 text-xs text-ink-500">{t("list.found", { count: events.length })}{q ? t("list.foundFor", { q }) : null}{cat ? <> · {EVENT_CATEGORY_LABEL[cat]}</> : null}</p>}

      <section className="space-y-3">
        {upcoming.length === 0 && <Panel className="p-4 text-center text-xs text-slate-500">{filtered ? t("list.emptyFiltered") : t("list.empty")}</Panel>}
        {upcoming.length > 0 && <div className={group}>{upcoming.map((e) => <EventTile key={e.id} e={e} cat={EVENT_CATEGORY_LABEL} t={t} loc={loc} />)}</div>}
        <div className="hidden gap-4 lg:grid lg:grid-cols-4 xl:grid-cols-5">{upcoming.map((e) => <EventCard key={e.id} e={e} cat={EVENT_CATEGORY_LABEL} t={t} loc={loc} />)}</div>
      </section>
      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold text-slate-900 max-lg:text-[16px] max-lg:font-bold">{t("list.past")}</h2>
          <div className={group}>{past.map((e) => <EventTile key={e.id} e={e} past cat={EVENT_CATEGORY_LABEL} t={t} loc={loc} />)}</div>
          <div className="hidden gap-4 lg:grid lg:grid-cols-4 xl:grid-cols-5">{past.map((e) => <EventCard key={e.id} e={e} past cat={EVENT_CATEGORY_LABEL} t={t} loc={loc} />)}</div>
        </section>
      )}
    </div>
  );
}
