import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate, fmtDateTime, number, rupiah } from "@/lib/format";
import { categoryLabels } from "@/lib/services/event-category";
import { Card } from "@/components/ui";
import { EventFilters } from "@/components/affiliate/EventFilters";

export const metadata = { title: "Event Mendunia" };
export const dynamic = "force-dynamic";

type Ev = Awaited<ReturnType<typeof load>>[number];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Event cocok jika namanya/lokasinya memuat kata kunci dan jadwalnya beririsan dengan rentang tanggal (WIB). */
const load = ({ q, from, to }: { q: string; from: string; to: string }) => prisma.event.findMany({
  where: {
    status: "PUBLISHED",
    AND: [
      ...(q ? [{ OR: [{ name: { contains: q } }, { location: { contains: q } }] }] : []),
      ...(to ? [{ startAt: { lte: new Date(`${to}T23:59:59.999+07:00`) } }] : []),
      ...(from ? [{ OR: [{ endAt: { gte: new Date(`${from}T00:00:00+07:00`) } }, { endAt: null, startAt: { gte: new Date(`${from}T00:00:00+07:00`) } }] }] : []),
    ],
  },
  orderBy: { startAt: "asc" },
  include: { ticketTypes: { where: { isActive: true }, select: { normalPrice: true } }, _count: { select: { participants: { where: { status: { not: "CANCELLED" } } } } } },
});

function EventCard({ e, past, cat }: { e: Ev; past?: boolean; cat: Record<string, string> }) {
  return (
    <Card className={`overflow-hidden ${past ? "opacity-75" : ""}`}>
      {e.bannerUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={e.bannerUrl} alt={e.name} className="aspect-[16/9] w-full object-cover" />
      ) : (
        <Link href="/affiliate/program" aria-label={e.name} className="relative grid aspect-[16/9] w-full place-items-center overflow-hidden bg-gradient-to-br from-brand-50 via-sky-50 to-cyan-100">
          <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/50" />
          <span className="absolute -bottom-8 -left-4 h-20 w-20 rounded-full bg-brand-100/60" />
          <span className="relative grid h-12 w-12 place-items-center rounded-full border border-white/80 bg-white/80 text-brand-600 shadow-card sm:h-14 sm:w-14">
            <CalendarDays className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.6} />
          </span>
        </Link>
      )}
      <div className="p-3 sm:p-4">
        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-600 sm:text-[11px]">{cat[e.category]}</span>
        <h3 className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900 sm:text-[15px]"><Link href="/affiliate/program" className="hover:text-brand-600">{e.name}</Link></h3>
        <ul className="mt-2 hidden space-y-1 text-xs text-slate-600 sm:block">
          <li className="flex items-start gap-1.5"><CalendarDays className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" /> <span className="min-w-0">{fmtDateTime(e.startAt)}<span className="hidden sm:inline">{e.endAt ? ` – ${fmtDateTime(e.endAt)}` : ""}</span></span></li>
          {e.location && <li className="flex items-start gap-1.5"><MapPin className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" /> <span className="line-clamp-1 min-w-0 sm:line-clamp-none">{e.location}</span></li>}
          <li className="font-medium text-slate-800">{e.isPaid ? `Berbayar · ${rupiah(e.price)}` : e.ticketTypes.some((t) => t.normalPrice > 0) ? `Berbayar · ${rupiah(Math.min(...e.ticketTypes.filter((t) => t.normalPrice > 0).map((t) => t.normalPrice)))}` : "Gratis"}</li>
          <li className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5 shrink-0 text-slate-400" /> {number(e._count.participants)}{e.capacity > 0 ? ` / ${number(e.capacity)}` : ""} peserta</li>
        </ul>
        {e.description && <p className="mt-3 line-clamp-4 hidden whitespace-pre-line text-xs text-slate-500 sm:block">{e.description}</p>}
        <Link href="/affiliate/program" className="mt-2 inline-block text-[11px] font-medium text-brand-600 hover:underline sm:mt-3 sm:text-xs">Lihat program →</Link>
      </div>
    </Card>
  );
}

export default async function AffiliateEventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/affiliate");
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };
  const q = one("q").slice(0, 100);
  let from = one("from"), to = one("to");
  if (!DATE_RE.test(from)) from = "";
  if (!DATE_RE.test(to)) to = "";
  if (from && to && from > to) [from, to] = [to, from];
  const filtered = !!(q || from || to);
  const events = await load({ q, from, to });
  const now = new Date();
  const upcoming = events.filter((e) => (e.endAt ?? e.startAt) >= now);
  const past = events.filter((e) => (e.endAt ?? e.startAt) < now).reverse();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Event Mendunia</h1>
        <p className="text-sm text-slate-500">Daftar event yang sedang dibuka. Data diambil langsung dari menu Event di admin.</p>
      </div>
      <EventFilters q={q} from={from} to={to} />
      {filtered && <p className="-mt-3 pl-1 text-xs text-ink-500">{events.length} event ditemukan{q ? <> untuk “{q}”</> : null}{from || to ? <> · {from ? fmtDate(`${from}T00:00:00+07:00`) : "awal"} – {to ? fmtDate(`${to}T00:00:00+07:00`) : "seterusnya"}</> : null}</p>}

      <section className="space-y-3">
        {upcoming.length === 0 && <Card className="p-4 text-center text-xs text-slate-500">{filtered ? "Tidak ada event yang akan datang untuk pencarian ini." : "Belum ada event yang akan datang."}</Card>}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5">{upcoming.map((e) => <EventCard key={e.id} e={e} cat={EVENT_CATEGORY_LABEL} />)}</div>
      </section>
      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold text-slate-900">Sudah berlalu</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5">{past.map((e) => <EventCard key={e.id} e={e} past cat={EVENT_CATEGORY_LABEL} />)}</div>
        </section>
      )}
    </div>
  );
}
