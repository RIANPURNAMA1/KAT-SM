import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Clock, MapPin, Ticket, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate, number, rupiah } from "@/lib/format";
import { categoryLabels, listEventCategories } from "@/lib/services/event-category";
import { Panel } from "@/components/affiliate/Panel";
import { EventFilters } from "@/components/affiliate/EventFilters";

export const metadata = { title: "Event Mendunia" };
export const dynamic = "force-dynamic";

type Ev = Awaited<ReturnType<typeof load>>[number];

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
const dayOf = (d: Date) => d.toLocaleDateString("id-ID", { timeZone: WIB, day: "numeric" });
const monOf = (d: Date) => d.toLocaleDateString("id-ID", { timeZone: WIB, month: "short" });
const timeOf = (d: Date) => `${d.toLocaleTimeString("id-ID", { timeZone: WIB, hour: "2-digit", minute: "2-digit" }).replace(":", ".")} WIB`;

/** Kartu event: seluruh kartu adalah tautan ke detail event. Isi lengkap (tanggal, jam, lokasi, harga, peserta) tampil di semua ukuran layar. */
function EventCard({ e, past, cat }: { e: Ev; past?: boolean; cat: Record<string, string> }) {
  const prices = e.ticketTypes.filter((t) => t.normalPrice > 0).map((t) => t.normalPrice);
  const priceLabel = e.isPaid ? `Berbayar · ${rupiah(e.price)}` : prices.length ? `Berbayar · mulai ${rupiah(Math.min(...prices))}` : "Gratis";
  const sameDay = e.endAt && dayOf(e.endAt) === dayOf(e.startAt) && monOf(e.endAt) === monOf(e.startAt);
  return (
    <Link href={`/member/events/${e.id}`} aria-label={`Lihat detail event ${e.name}`} className="group block h-full active:scale-[.99]">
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
            <b className="text-[13px] font-extrabold">{dayOf(e.startAt)}</b>
            <span className="text-[8px] font-semibold uppercase">{monOf(e.startAt)}</span>
          </span>
          {past && <span className="absolute left-2 top-2 rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-semibold text-white">Selesai</span>}
        </div>
        <div className="flex flex-1 flex-col p-3 sm:p-4">
          <span className="w-fit rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-600 sm:text-[11px]">{cat[e.category] ?? e.category}</span>
          <h3 className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900 group-hover:text-brand-600 sm:text-[15px]">{e.name}</h3>
          <ul className="mt-2 space-y-1 text-[11px] text-slate-600 sm:text-xs">
            <li className="flex items-start gap-1.5"><Clock className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="min-w-0">{timeOf(e.startAt)}{e.endAt ? (sameDay ? ` – ${timeOf(e.endAt)}` : ` · s/d ${fmtDate(e.endAt)}`) : ""}</span></li>
            {e.location && <li className="flex items-start gap-1.5"><MapPin className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="line-clamp-2 min-w-0">{e.location}</span></li>}
            <li className="hidden items-center gap-1.5 sm:flex"><Ticket className="h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="font-semibold text-slate-800">{priceLabel}</span></li>
            <li className="hidden items-center gap-1.5 sm:flex"><Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />{number(e._count.participants)}{e.capacity > 0 ? ` / ${number(e.capacity)}` : ""} peserta</li>
          </ul>
          {e.description && <p className="mt-2.5 hidden line-clamp-3 whitespace-pre-line text-xs text-slate-500 sm:block">{e.description}</p>}
          <span className="mt-auto inline-flex items-center pt-3 text-[11px] font-semibold text-brand-600 group-hover:underline sm:text-xs">Lihat detail event →</span>
        </div>
      </Panel>
    </Link>
  );
}

/** Kartu event mobile (grid 2 kolom): poster utuh mengikuti rasio aslinya, tanggal di pojok kiri atas. */
function EventTile({ e, past, cat }: { e: Ev; past?: boolean; cat: Record<string, string> }) {
  const prices = e.ticketTypes.filter((t) => t.normalPrice > 0).map((t) => t.normalPrice);
  const priceLabel = e.isPaid ? rupiah(e.price) : prices.length ? `mulai ${rupiah(Math.min(...prices))}` : "Gratis";
  return (
    <Link href={`/member/events/${e.id}`} aria-label={`Lihat detail event ${e.name}`} className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-card transition active:scale-[.98] ${past ? "opacity-70" : ""}`}>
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
          {dayOf(e.startAt)} {monOf(e.startAt)}
        </span>
        {past && <span className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-semibold text-white">Selesai</span>}
      </div>
      <div className="flex flex-1 flex-col px-1 pb-1 pt-2">
        <p className="truncate text-[10.5px] font-semibold text-primary">{cat[e.category] ?? e.category}</p>
        <p className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900">{e.name}</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500"><Clock className="h-3 w-3 shrink-0" />{timeOf(e.startAt)}</p>
        {e.location && <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{e.location}</span></p>}
        <p className="mt-auto flex items-center gap-2 pt-2 text-[11px] text-slate-500">
          <span className={`rounded-md px-1.5 py-px font-semibold ${priceLabel === "Gratis" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>{priceLabel}</span>
          <span className="inline-flex items-center gap-1"><Users className="h-3 w-3 text-slate-400" />{number(e._count.participants)}{e.capacity > 0 ? `/${number(e.capacity)}` : ""}</span>
        </p>
      </div>
    </Link>
  );
}

// Mobile: grid 2 kolom, kartu rata atas (tinggi poster bisa berbeda karena tidak dipotong).
const group = "grid grid-cols-2 items-start gap-3 lg:hidden";

export default async function AffiliateEventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };
  const q = one("q").slice(0, 100);
  const categories = (await listEventCategories({ activeOnly: true })).map((c) => ({ key: c.key, label: c.label }));
  const cat = categories.some((c) => c.key === one("kategori")) ? one("kategori") : "";
  const filtered = !!(q || cat);
  const events = await load({ q, cat });
  const now = new Date();
  // Event yang ditandai Selesai oleh admin masuk "sudah lewat" walau tanggalnya belum tiba.
  const selesai = (e: Ev) => e.status === "COMPLETED" || (e.endAt ?? e.startAt) < now;
  const upcoming = events.filter((e) => !selesai(e));
  const past = events.filter(selesai).reverse();

  return (
    <div className="space-y-6 max-lg:space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 max-lg:text-[22px]">Event Mendunia</h1>
        <p className="text-sm text-slate-500 max-lg:mt-1 max-lg:text-[12.5px] max-lg:leading-relaxed">Daftar event yang sedang dibuka. Data diambil langsung dari menu Event di admin.</p>
      </div>
      <EventFilters q={q} cat={cat} categories={categories} />
      {filtered && <p className="-mt-3 pl-1 text-xs text-ink-500">{events.length} event ditemukan{q ? <> untuk “{q}”</> : null}{cat ? <> · {EVENT_CATEGORY_LABEL[cat]}</> : null}</p>}

      <section className="space-y-3">
        {upcoming.length === 0 && <Panel className="p-4 text-center text-xs text-slate-500">{filtered ? "Tidak ada event yang akan datang untuk pencarian ini." : "Belum ada event yang akan datang."}</Panel>}
        {upcoming.length > 0 && <div className={group}>{upcoming.map((e) => <EventTile key={e.id} e={e} cat={EVENT_CATEGORY_LABEL} />)}</div>}
        <div className="hidden gap-4 lg:grid lg:grid-cols-4 xl:grid-cols-5">{upcoming.map((e) => <EventCard key={e.id} e={e} cat={EVENT_CATEGORY_LABEL} />)}</div>
      </section>
      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold text-slate-900 max-lg:text-[16px] max-lg:font-bold">Sudah berlalu</h2>
          <div className={group}>{past.map((e) => <EventTile key={e.id} e={e} past cat={EVENT_CATEGORY_LABEL} />)}</div>
          <div className="hidden gap-4 lg:grid lg:grid-cols-4 xl:grid-cols-5">{past.map((e) => <EventCard key={e.id} e={e} past cat={EVENT_CATEGORY_LABEL} />)}</div>
        </section>
      )}
    </div>
  );
}
