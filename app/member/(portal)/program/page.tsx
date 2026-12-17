import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, CalendarDays, ChevronRight, MapPin, Search, X } from "lucide-react";
import { prisma } from "@/lib/db";
import { syncBdkPrice } from "@/lib/bdk";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { categoryLabels } from "@/lib/services/event-category";
import { Panel } from "@/components/affiliate/Panel";
import { EventThumb } from "@/components/affiliate/EventThumb";
import { ProgramLink } from "@/components/affiliate/ProgramLink";
import { ProductThumb } from "@/components/affiliate/ProductThumb";
import { getLocale, getTranslations } from "next-intl/server";
import { intlLocale } from "@/i18n/config";

export async function generateMetadata() {
  const t = await getTranslations("program");
  return { title: t("list.metaTitle") };
}
export const dynamic = "force-dynamic";

type SP = Promise<{ q?: string; tipe?: string; kategori?: string }>;

export default async function AffiliateProgramPage({ searchParams }: { searchParams: SP }) {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const t = await getTranslations("program");
  const tc = await getTranslations("common");
  const loc = intlLocale(await getLocale());
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  await syncBdkPrice();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const tipe = sp.tipe === "program" || sp.tipe === "event" ? sp.tipe : "semua";
  const kategori = sp.kategori && EVENT_CATEGORY_LABEL[sp.kategori] ? sp.kategori : "";
  const filtering = Boolean(q || tipe !== "semua" || kategori);
  const [events, products] = await Promise.all([
    tipe === "program" ? Promise.resolve([]) : prisma.event.findMany({
      where: {
        status: "PUBLISHED", startAt: { gte: new Date() },
        ...(kategori ? { category: kategori as never } : {}),
        ...(q ? { OR: [{ name: { contains: q } }, { location: { contains: q } }, { description: { contains: q } }] } : {}),
      },
      orderBy: { startAt: "asc" }, take: filtering ? 40 : 8,
    }),
    tipe === "event" || kategori ? Promise.resolve([]) : prisma.product.findMany({
      where: { status: "ACTIVE", ...(q ? { OR: [{ name: { contains: q } }, { code: { contains: q } }, { description: { contains: q } }] } : {}) },
      orderBy: { code: "asc" }, select: { id: true, code: true, name: true, description: true, imageUrl: true, comingSoon: true },
    }),
  ]);
  const href = (o: Partial<{ q: string; tipe: string; kategori: string }>) => {
    const n = { q, tipe: tipe === "semua" ? "" : tipe, kategori, ...o };
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(n)) if (v) u.set(k, v);
    const str = u.toString();
    return `/member/program${str ? `?${str}` : ""}`;
  };
  const chip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${on ? "border-transparent logo-grad-bar text-white" : "border-slate-200/80 bg-white text-ink-700 hover:border-slate-300"}`;

  const day = (d: Date) => d.toLocaleDateString(loc, { timeZone: "Asia/Jakarta", day: "numeric" });
  const mon = (d: Date) => d.toLocaleDateString(loc, { timeZone: "Asia/Jakarta", month: "short" });
  const time = (d: Date) => d.toLocaleTimeString(loc, { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="space-y-7 max-lg:space-y-5">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink max-lg:text-[22px] max-lg:font-bold md:text-[34px]">{t("list.title")}</h1>
        <p className="mt-1 text-[13px] text-ink-500 max-lg:text-[12.5px] max-lg:leading-relaxed md:text-sm">{t("list.subtitle")}</p>
      </div>

      {/* Cari & filter */}
      <div className="space-y-2.5 max-lg:space-y-3">
        <form action="/member/program" method="get" className="flex gap-2">
          {tipe !== "semua" && <input type="hidden" name="tipe" value={tipe} />}
          {kategori && <input type="hidden" name="kategori" value={kategori} />}
          <div className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 focus-within:border-primary max-lg:rounded-2xl max-lg:border-slate-200/80 max-lg:shadow-[0_6px_16px_-12px_rgba(15,23,42,.3)] md:h-11">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input name="q" defaultValue={q} placeholder={t("list.searchPlaceholder")} className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400 max-lg:text-[14px] md:text-sm" />
          </div>
          <button aria-label={tc("search")} className="h-12 shrink-0 rounded-full logo-grad-bar px-5 text-sm font-semibold text-white max-lg:grid max-lg:w-12 max-lg:place-items-center max-lg:rounded-2xl max-lg:px-0 max-lg:shadow-[0_8px_16px_-8px_rgba(2,91,149,.6)] md:h-11">
            <Search className="h-5 w-5 lg:hidden" /><span className="hidden lg:inline">{tc("search")}</span>
          </button>
        </form>
        {/* Mobile: segmented control tipe + chip kategori (ala aplikasi) */}
        <div className="grid grid-cols-3 rounded-xl bg-slate-200/60 p-1 lg:hidden">
          {(["semua", "program", "event"] as const).map((k) => (
            <Link key={k} href={href({ tipe: k === "semua" ? "" : k, kategori: k === "program" ? "" : kategori })} scroll={false}
              className={`grid h-9 place-items-center rounded-lg text-[13px] font-semibold transition ${tipe === k ? "bg-white text-ink shadow-sm" : "text-ink-500"}`}>{t(`list.type.${k}`)}</Link>
          ))}
        </div>
        {tipe !== "program" && (
          <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 lg:hidden">
            {Object.entries(EVENT_CATEGORY_LABEL).map(([k, l]) => (
              <Link key={k} href={href({ kategori: kategori === k ? "" : k })} scroll={false}
                className={`h-8 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[12px] font-medium leading-[30px] transition ${kategori === k ? "border-transparent logo-grad-bar text-white" : "border-slate-200/80 bg-white text-ink-700"}`}>{l}</Link>
            ))}
          </div>
        )}
        <div className="scrollbar-none -mx-1 hidden gap-1.5 overflow-x-auto px-1 pb-0.5 lg:flex">
          {(["semua", "program", "event"] as const).map((k) => (
            <Link key={k} href={href({ tipe: k === "semua" ? "" : k, kategori: k === "program" ? "" : kategori })} scroll={false} className={chip(tipe === k)}>{t(`list.type.${k}`)}</Link>
          ))}
          {tipe !== "program" && <span className="mx-1 w-px shrink-0 self-stretch bg-slate-200" />}
          {tipe !== "program" && Object.entries(EVENT_CATEGORY_LABEL).map(([k, l]) => (
            <Link key={k} href={href({ kategori: kategori === k ? "" : k })} scroll={false} className={chip(kategori === k)}>{l}</Link>
          ))}
        </div>
        {filtering && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
            <span>{t.rich(q ? "list.foundQuery" : "list.found", { programs: products.length, events: events.length, q, b: (c) => <b className="text-ink">{c}</b> })}</span>
            <Link href="/member/program" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"><X className="h-3 w-3" /> {t("list.reset")}</Link>
          </p>
        )}
      </div>

      {filtering && products.length === 0 && events.length === 0 && (
        <Panel className="p-8 text-center">
          <p className="text-sm font-semibold text-ink">{t("list.noResults")}</p>
          <p className="mt-1 text-xs text-ink-500">{t("list.noResultsHint")}</p>
        </Panel>
      )}

      {/* Program */}
      {(tipe !== "event" && !kategori) && (!filtering || products.length > 0) && (
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink max-lg:text-[16px] max-lg:font-bold">{t("list.programsHeading")}</h2>
          <span className="text-xs text-ink-500">{t("list.programCount", { count: products.length })}</span>
        </div>
        {products.length === 0 && <Panel className="p-4 text-center text-xs text-slate-500">{t("list.noPrograms")}</Panel>}
        {/* Mobile: daftar berkelompok */}
        {products.length > 0 && (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card lg:hidden">
            {products.map((p) => (
              <ProgramLink key={p.id} href={`/member/program/${encodeURIComponent(p.code)}`} comingSoon={p.comingSoon} name={p.name} className="flex items-center gap-3 px-3.5 py-3 transition active:bg-slate-50">
                {/* Sama dengan daftar event: tinggi tetap, lebar mengikuti rasio asli gambar (utuh, tidak terpotong) */}
                {p.imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={p.imageUrl} alt={p.name} className={`h-14 w-auto max-w-[104px] shrink-0 rounded-xl object-contain ring-1 ring-slate-200/70 ${p.comingSoon ? "opacity-55 grayscale" : ""}`} />
                ) : (
                  <div className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100 [&>*]:!aspect-square [&>*]:h-full [&_span.relative]:!h-8 [&_span.relative]:!w-8 [&_svg]:!h-4 [&_svg]:!w-4 ${p.comingSoon ? "opacity-55 grayscale" : ""}`}>
                    <ProductThumb url={null} name={p.name} />
                  </div>
                )}
                <div className={`min-w-0 flex-1 ${p.comingSoon ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md bg-primary/10 px-1.5 py-px text-[10px] font-bold text-primary">{p.code}</span>
                    {p.comingSoon && <span className="rounded-md bg-amber-400 px-1.5 py-px text-[9px] font-bold uppercase text-white">Soon</span>}
                  </div>
                  <p className="mt-1 truncate text-[13.5px] font-semibold text-ink">{p.name}</p>
                  <p className="truncate text-[11.5px] text-ink-500">{p.comingSoon ? tc("comingSoon") : p.description || t("list.viewDetailCta")}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
              </ProgramLink>
            ))}
          </div>
        )}
        <div className="hidden grid-cols-2 gap-3 sm:gap-4 lg:grid lg:grid-cols-4">
          {products.map((p) => (
            <ProgramLink key={p.id} href={`/member/program/${encodeURIComponent(p.code)}`} comingSoon={p.comingSoon} name={p.name} className="group block">
              <Panel className="card-edge shine-edge relative h-full overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-soft">
                <div className="relative">
                  <div className={p.comingSoon ? "opacity-55 grayscale" : undefined}><ProductThumb url={p.imageUrl} name={p.name} /></div>
                  {/* Program belum terintegrasi: lencana kuning "Soon" seperti di Menu Cepat */}
                  {p.comingSoon && <span className="absolute right-2 top-2 z-10 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-white shadow-sm">Soon</span>}
                  <span className="pointer-events-none absolute inset-0 hidden place-items-center bg-slate-900/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100 lg:grid">
                    <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-ink shadow-soft">{p.comingSoon ? tc("comingSoon") : <>{t("list.detailHover")} <ArrowUpRight className="h-4 w-4" /></>}</span>
                  </span>
                </div>
                <div className={`p-3 sm:p-4 ${p.comingSoon ? "opacity-55" : ""}`}>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-bold text-primary">{p.code}</span>
                  <p className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug text-ink sm:text-[15px]">{p.name}</p>
                  {p.description && <p className="mt-1 hidden line-clamp-2 text-xs leading-relaxed text-ink-500 sm:block">{p.description}</p>}
                </div>
              </Panel>
            </ProgramLink>
          ))}
        </div>
      </section>
      )}

      {/* Event */}
      {tipe !== "program" && (!filtering || events.length > 0) && (
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink max-lg:text-[16px] max-lg:font-bold">{t("list.upcomingEvents")}</h2>
          <Link href="/member/events" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline max-lg:text-[12.5px]">{tc("viewAll")} <ArrowUpRight className="h-3.5 w-3.5 max-lg:hidden" /></Link>
        </div>
        {events.length === 0 && <Panel className="p-4 text-center text-xs text-slate-500">{t("list.noEvents")}</Panel>}
        {/* Mobile: daftar berkelompok, desain sama dengan daftar Program (thumbnail + label + nama + keterangan). */}
        {events.length > 0 && (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card lg:hidden">
            {events.map((e) => (
              <Link key={e.id} href={`/member/events/${e.id}`} className="flex items-center gap-3 px-3.5 py-3 transition active:bg-slate-50">
                {/* Thumbnail tinggi tetap, lebar mengikuti rasio asli banner: gambar utuh, tidak terpotong */}
                {e.bannerUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={e.bannerUrl} alt={e.name} className="h-14 w-auto max-w-[104px] shrink-0 rounded-xl object-contain ring-1 ring-slate-200/70" />
                ) : (
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100 [&>*]:!aspect-square [&>*]:h-full [&_span.relative]:!h-8 [&_span.relative]:!w-8 [&_svg]:!h-4 [&_svg]:!w-4">
                    <EventThumb url={null} name={e.name} />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md bg-primary/10 px-1.5 py-px text-[10px] font-bold text-primary">{day(e.startAt)} {mon(e.startAt)}</span>
                    <span className="truncate text-[10px] font-semibold text-ink-500">{EVENT_CATEGORY_LABEL[e.category]}</span>
                  </div>
                  <p className="mt-1 truncate text-[13.5px] font-semibold text-ink">{e.name}</p>
                  <p className="truncate text-[11.5px] text-ink-500">{time(e.startAt)} {tc("wib")}{e.location ? ` · ${e.location}` : ""}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
              </Link>
            ))}
          </div>
        )}
        <div className="hidden grid-cols-2 gap-3 sm:gap-4 lg:grid lg:grid-cols-4">
          {events.map((e) => (
            <Link key={e.id} href={`/member/events/${e.id}`} className="group block">
              <Panel className="card-edge shine-edge relative h-full overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-soft">
                <div className="relative">
                  <EventThumb url={e.bannerUrl} name={e.name} />
                  <span className="absolute left-2 top-2 grid min-w-[40px] place-content-center rounded-lg bg-white/95 px-2 py-1 text-center leading-none text-primary shadow-card">
                    <b className="text-base font-extrabold">{day(e.startAt)}</b>
                    <span className="mt-0.5 text-[9.5px] font-semibold uppercase">{mon(e.startAt)}</span>
                  </span>
                  <span className="pointer-events-none absolute inset-0 hidden place-items-center bg-slate-900/45 opacity-0 transition-opacity duration-200 group-hover:opacity-100 lg:grid">
                    <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-ink shadow-soft">{t("list.viewEvent")} <ArrowUpRight className="h-4 w-4" /></span>
                  </span>
                </div>
                <div className="p-3 sm:p-4">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-ink-700">{EVENT_CATEGORY_LABEL[e.category]}</span>
                  <p className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug text-ink sm:text-[15px]">{e.name}</p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-500 sm:text-xs"><CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" /> {time(e.startAt)} {tc("wib")}</p>
                  {e.location && <p className="mt-0.5 flex items-start gap-1.5 text-[11px] text-ink-500 sm:text-xs"><MapPin className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" /> <span className="line-clamp-1">{e.location}</span></p>}
                </div>
              </Panel>
            </Link>
          ))}
        </div>
      </section>
      )}
    </div>
  );
}
