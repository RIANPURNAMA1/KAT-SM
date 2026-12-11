import Link from "next/link";
import { MainDashboardPanel } from "@/components/affiliate/MainDashboardPanel";
import { ComingSoonTile } from "@/components/affiliate/ComingSoonTile";
import { type LucideIcon, BarChart3, Briefcase, CalendarDays, Clock, FileText, Trophy, Lock, CheckCircle2, UserRound, PlayCircle, MessageCircle, FolderOpen, XCircle, PauseCircle, ShoppingCart, Coins, Wallet, MapPin, SlidersHorizontal, LayoutDashboard, Wrench } from "lucide-react";
import { HighlightCarousel } from "@/components/affiliate/HighlightCarousel";
import { EventButton, OfferCard, SlideImage } from "@/components/affiliate/OfferSlide";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate, number, rupiah } from "@/lib/format";
import { FOLLOW_UP_LABEL } from "@/lib/services/lead";
import { Card, EmptyRow, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { PromoLinksCard } from "@/components/affiliate/PromoLinksCard";
import { CompactBalance } from "@/components/affiliate/CompactBalance";
import { FeatureSearch } from "@/components/affiliate/FeatureSearch";
import { claimableEvents, eventSaldo } from "@/lib/services/ticket";
import { getBalances, totalOf } from "@/lib/services/wallet";
import { ParticipantTracking } from "@/components/affiliate/ParticipantTracking";
import { JoinProgramCard } from "@/components/affiliate/JoinProgramCard";
import { joinProgramData } from "@/lib/services/join-program";
import { EventThumb } from "@/components/affiliate/EventThumb";
import { categoryLabels } from "@/lib/services/event-category";
import { CopyLink } from "../CopyLink";
import { AnalyticsSection } from "../AnalyticsSection";
import { AnalyticsSheet } from "../AnalyticsSheet";
import { VideoPlayer } from "../VideoPlayer";
import { VideoReplay } from "../VideoReplay";
import { getOnboarding } from "@/lib/services/onboarding";
import { joinProduct, leaveProduct } from "../actions";

export const metadata = { title: "Dashboard Affiliate" };
export const dynamic = "force-dynamic";

const VIEW = {
  PENDING: { icon: Clock, tone: "bg-amber-50 text-amber-500", title: "Menunggu verifikasi admin", text: "Pendaftaran Anda sudah kami terima dan sedang diverifikasi oleh tim KAT SM. Dashboard akan aktif setelah pendaftaran disetujui." },
  REJECTED: { icon: XCircle, tone: "bg-rose-50 text-rose-500", title: "Pendaftaran ditolak", text: "Mohon maaf, pendaftaran Anda belum dapat disetujui." },
  SUSPENDED: { icon: PauseCircle, tone: "bg-slate-100 text-slate-500", title: "Akun ditangguhkan", text: "Akun affiliate Anda sedang ditangguhkan. Hubungi admin untuk informasi lebih lanjut." },
  INACTIVE: { icon: PauseCircle, tone: "bg-slate-100 text-slate-500", title: "Akun tidak aktif", text: "Akun affiliate Anda tidak aktif. Hubungi admin untuk informasi lebih lanjut." },
} as const;

export default async function AffiliateHome() {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const aff = (await getCurrentAffiliate())!;

  if (aff.status !== "APPROVED") {
    const v = VIEW[aff.status as keyof typeof VIEW] ?? VIEW.PENDING;
    const Icon = v.icon;
    return (
      <div className="mx-auto max-w-lg rounded-md border border-slate-200/70 bg-white p-8 text-center shadow-card">
        <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${v.tone}`}><Icon className="h-8 w-8" /></span>
        <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900">{v.title}</h1>
        <p className="mt-2 text-sm text-slate-500">Halo, {aff.name}. {v.text}</p>
        {aff.statusReason && (
          <p className="mt-4 rounded-md border border-slate-100 bg-slate-50 p-3 text-left text-xs text-slate-600">Catatan admin: {aff.statusReason}</p>
        )}
      </div>
    );
  }

  const ob = await getOnboarding(aff.id);
  const total = ob.videos.length;
  const allDone = total === 0 || ob.doneCount >= total;
  // Video aktif = video pertama yang belum selesai.
  const currentIdx = ob.videos.findIndex((v) => !ob.doneIds.has(v.id));

  const [upcoming, joinData, balances, eventSales, claimableIds] = await Promise.all([
    prisma.event.findMany({ where: { status: "PUBLISHED", startAt: { gte: new Date() } }, orderBy: { startAt: "asc" }, take: 6, select: { id: true, name: true, startAt: true, location: true, category: true, bannerUrl: true } }),
    joinProgramData(aff.id, aff.code),
    getBalances(aff.id),
    // Saldo Event = hasil penjualan tiket lunas lewat kuota affiliate yang belum diklaim (klaim dibuka setelah event selesai).
    eventSaldo(aff.id),
    claimableEvents(aff.id),
  ]);
  const bal = totalOf(balances);
  const balanceData = {
    program: { balance: bal.available, lines: [{ label: "Total komisi", amount: bal.credited }, { label: "Dipakai iklan", amount: bal.allocated + bal.spent }] },
    event: { balance: eventSales.unclaimed, tickets: eventSales.unclaimedTickets + eventSales.claimedTickets, claimable: claimableIds.length > 0 && eventSales.pendingAmount === 0, pending: eventSales.pendingAmount },
  };
  const shortcuts: { label: string; icon: LucideIcon; href: string; tone: string; external?: boolean; disabled?: boolean; img?: string; soon?: boolean }[] = [
    { label: "Grup KAT SM", icon: MessageCircle, href: ob.groupUrl ?? "#", tone: "bg-emerald-500 text-white", external: true, disabled: !ob.groupUrl },
    { label: "SM-Class", icon: FolderOpen, href: ob.materialsUrl ?? "#", tone: "bg-amber-500 text-white", external: true, disabled: !ob.materialsUrl },
    { label: "Program", icon: Briefcase, href: "/affiliate/program", tone: "bg-primary text-white" },
    { label: "Event", icon: CalendarDays, href: "/affiliate/events", tone: "bg-violet-600 text-white" },
    { label: "Tools", icon: Wrench, href: "/affiliate/tools", tone: "bg-pink-500 text-white" },
    { label: "Laporan Iklan", icon: BarChart3, href: "/affiliate/laporan-iklan", tone: "bg-sky-600 text-white", soon: true },
    { label: "E-Form Enagic", icon: FileText, href: ob.eformUrl ?? "#", tone: "bg-white text-primary !ring-slate-200", external: true, disabled: !ob.eformUrl, img: "/logo-enegic.png", soon: true },
    { label: "Enagic Rank", icon: Trophy, href: ob.rankUrl ?? "#", tone: "bg-white text-primary !ring-slate-200", external: true, disabled: !ob.rankUrl, img: "/logo-enegic.png", soon: true },
  ];
  const dl = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;
  const day = (d: Date) => d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric" });
  const mon = (d: Date) => d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", month: "short" });
  const nextEvent = upcoming[0];
  const bdk = joinData.programs.find((r) => r.code === "BDK");
  const Head = ({ title, href, label = "Lihat semua" }: { title: string; href?: string; label?: string }) => (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h2>
      {href && <Link href={href} className="text-[13px] font-medium text-primary">{label}</Link>}
    </div>
  );
  return (
    <div className="space-y-4">
      {/* ===== Mobile: pita biru (pencarian) menyambung header ===== */}
      <div className="-mx-4 -mt-3 bg-primary px-4 pb-14 pt-3 lg:hidden">
        <div className="flex gap-2.5">
          <FeatureSearch className="min-w-0 flex-1" variant="band" />
          <EventButton event="open-analytics" label="Analitik Dashboard"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/40 bg-white/10 text-white active:scale-95">
            <SlidersHorizontal className="h-5 w-5" />
          </EventButton>
        </div>
        <EventButton event="toggle-main-dashboard" label="Main Dashboard"
          className="mt-2.5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-white text-[13px] font-bold text-primary shadow-[0_8px_18px_-10px_rgba(0,0,0,.45)] active:scale-[.98]">
          <LayoutDashboard className="h-[18px] w-[18px]" /> Main Dashboard
        </EventButton>
      </div>

      {/* Lembar konten: putih membulat di mobile, biasa di desktop */}
      <div className="dash-sheet-root space-y-4 max-lg:relative max-lg:-mx-4 max-lg:-mb-[8.75rem] max-lg:!mt-[-2.25rem] max-lg:min-h-[70vh] max-lg:rounded-t-[30px] max-lg:bg-white max-lg:px-5 max-lg:pb-[6.5rem] max-lg:pt-7">
      <MainDashboardPanel />
      <div className="space-y-9 lg:hidden">
        {/* Ringkasan: carousel ala "Special Offers" */}
        <section className="rv">
          <Head title="Ringkasan Saya" href="/affiliate/program" label="Program" />
          <HighlightCarousel>
            {bdk && (
              <OfferCard
                tag="Program BDK"
                title="Bisnis di Korea"
                value={<p className="text-[30px] font-extrabold leading-none tracking-tight text-ink">{number(bdk.join)}<span className="ml-1 text-xs font-semibold text-ink-500">join</span></p>}
                sub={<p className="mt-1 truncate text-[10.5px] text-ink-500">{number(bdk.clicks ?? 0)} klik · {number(bdk.leads ?? 0)} leads</p>}
                action={{ label: "Buka Program", href: `/affiliate/program/${encodeURIComponent(bdk.code ?? "BDK")}` }}
                visual={
                  <div className="grid h-full w-full place-items-center bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-white">
                    <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
                    <span className="relative ml-6 grid h-14 w-14 place-items-center rounded-full bg-white/15"><Briefcase className="h-7 w-7" /></span>
                  </div>
                }
              />
            )}
            <OfferCard
              tag="Data Join Program"
              title="Peserta Join"
              value={<p className="text-[30px] font-extrabold leading-none tracking-tight text-ink">{number(joinData.total)}<span className="ml-1 text-xs font-semibold text-ink-500">join</span></p>}
              sub={<p className="mt-1 text-[10.5px] leading-snug text-ink-500">Dari program & event</p>}
              action={{ label: "Analitik", event: "open-analytics" }}
              visual={
                <div className="grid h-full w-full place-items-center bg-gradient-to-br from-primary-700 via-primary to-brand-400 text-white">
                  <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
                  <span className="relative ml-6 grid h-14 w-14 place-items-center rounded-full bg-white/15"><UserRound className="h-7 w-7" /></span>
                </div>
              }
            />
            {nextEvent ? (
              <OfferCard
                tag="Event Terdekat"
                title={nextEvent.name}
                value={<p className="text-[26px] font-extrabold leading-none tracking-tight text-ink">{day(nextEvent.startAt)}<span className="ml-1 text-sm font-semibold uppercase text-ink-500">{mon(nextEvent.startAt)}</span></p>}
                sub={nextEvent.location ? <p className="mt-1 truncate text-[10.5px] text-ink-500">{nextEvent.location}</p> : undefined}
                action={{ label: "Promosikan", href: `/affiliate/events/${nextEvent.id}` }}
                visual={nextEvent.bannerUrl ? <SlideImage url={nextEvent.bannerUrl} alt={nextEvent.name} /> : <div className="h-full w-full [&>*]:!aspect-auto [&>*]:h-full [&>*]:w-full"><EventThumb url={null} name={nextEvent.name} /></div>}
              />
            ) : null}
          </HighlightCarousel>
        </section>

        <JoinProgramCard data={joinData} />

        {/* Menu cepat: kartu dengan ubin ikon berwarna lembut */}
        <section className="rv" style={dl(120)}>
          <Head title="Menu Cepat" href="/affiliate/bantuan" label="Bantuan" />
          <div className="dark-edge grid grid-cols-4 gap-x-1.5 gap-y-5 !rounded-xl border border-slate-200/70 bg-white px-3 py-5 shadow-card">
            {shortcuts.map((sc) => {
              const glyph = sc.img /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={sc.img} alt="" className="h-[30px] w-[30px] object-contain" /> : <sc.icon className="h-6 w-6" strokeWidth={1.9} />;
              if (sc.soon) return <ComingSoonTile key={sc.label} label={sc.label} icon={glyph} tone={sc.tone} />;
              const body = (
                <>
                  <span className={`grid h-14 w-14 place-items-center !rounded-xl shadow-sm ring-1 ring-black/[0.04] transition active:scale-90 ${sc.tone} ${sc.disabled ? "opacity-40" : ""}`}>{glyph}</span>
                  <span className="line-clamp-2 w-full text-center text-[11px] font-semibold leading-[1.15] text-ink-700">{sc.label}</span>
                </>
              );
              const cls = "flex min-w-0 flex-col items-center gap-2";
              if (sc.disabled) return <span key={sc.label} title="Link belum diatur admin" className={`${cls} cursor-not-allowed`}>{body}</span>;
              return sc.external
                ? <a key={sc.label} href={sc.href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>
                : <Link key={sc.label} href={sc.href} className={cls}>{body}</Link>;
            })}
          </div>
        </section>

        {/* Event mendatang: kartu gambar besar ala "Service Providers" */}
        {upcoming.length > 0 && (
          <section className="rv" style={dl(200)}>
            <Head title="Event Mendatang" href="/affiliate/events" />
            <div className="scrollbar-none -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1">
              {upcoming.map((e) => (
                <Link key={e.id} href={`/affiliate/events/${e.id}`} className="card-edge shine-edge relative group flex w-[62%] max-w-[230px] shrink-0 snap-start flex-col overflow-hidden !rounded-xl border border-slate-200/70 bg-white shadow-card transition active:scale-[.98]">
                  <div className="relative">
                    <EventThumb url={e.bannerUrl} name={e.name} />
                    <span className="absolute left-2.5 top-2.5 grid min-w-[40px] place-content-center rounded-lg bg-white/95 px-2 py-1 text-center leading-none text-primary shadow-card">
                      <b className="text-[15px] font-extrabold">{day(e.startAt)}</b>
                      <span className="mt-0.5 text-[9px] font-semibold uppercase">{mon(e.startAt)}</span>
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <span className="self-start rounded-md bg-primary-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-primary">{EVENT_CATEGORY_LABEL[e.category]}</span>
                    <p className="mt-2 line-clamp-2 min-h-[2.4em] text-[13px] font-semibold leading-snug text-ink">{e.name}</p>
                    <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-ink-500">
                      <p className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" />{e.startAt.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} WIB</p>
                      {e.location && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="truncate">{e.location}</span></p>}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Link promosi, tracking, dan saldo dirapatkan satu sama lain */}
        <div className="space-y-3">
          <PromoLinksCard affiliateId={aff.id} code={aff.code} />
          {joinData.bdkRows && <ParticipantTracking bdk={joinData.bdkRows} />}
          <CompactBalance data={balanceData} />
        </div>
      </div>

      {/* ===== Desktop ===== */}
      <div className="stagger hidden space-y-7 lg:block">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200/70 pb-4">
          <div>
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">Selamat Datang, {aff.name.split(/\s+/)[0]}</h1>
            <p className="mt-1 text-sm text-ink-500">Pantau performa promosi, saldo, dan komisi Anda dalam satu tempat.</p>
          </div>
          {aff.code && <span className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs text-ink-500">Kode affiliate <b className="ml-1 font-mono text-sm text-ink">{aff.code}</b></span>}
        </div>
        <div className="flex max-w-3xl flex-wrap items-center gap-2.5">
          <FeatureSearch className="min-w-[260px] max-w-xl flex-1" />
          <EventButton event="toggle-main-dashboard" label="Main Dashboard"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-white shadow-soft active:scale-95">
            <LayoutDashboard className="h-[18px] w-[18px]" /> Main Dashboard
          </EventButton>
        </div>
        <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_390px]">
          <div className="min-w-0 space-y-7">
            <JoinProgramCard data={joinData} />
            {joinData.bdkRows && <ParticipantTracking bdk={joinData.bdkRows} />}
          </div>
          <aside className="min-w-0 space-y-7">
            <CompactBalance data={balanceData} />
            <PromoLinksCard affiliateId={aff.id} code={aff.code} single />
          </aside>
        </div>
      </div>

      {/* Video berurutan */}
      {total > 0 && !allDone && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-slate-900">Video Ucapan Selamat Datang</h2>
            <span className="text-xs text-slate-500">{ob.doneCount} dari {total} selesai</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(ob.doneCount / total) * 100}%` }} /></div>
          {ob.videos.map((v, i) => {
            const done = ob.doneIds.has(v.id);
            const active = i === currentIdx;
            const locked = !done && !active;
            return (
              <Card key={v.id} className={`p-4 ${locked ? "opacity-70" : ""}`}>
                {done ? (
                  <VideoReplay videoId={v.id} kind={v.kind} url={v.url} youtubeId={v.youtubeId} title={v.title}>
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${done ? "bg-emerald-500 text-white" : active ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-400"}`}>
                    {done ? <CheckCircle2 className="h-5 w-5" /> : locked ? <Lock className="h-4 w-4" /> : <PlayCircle className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Video {i + 1}</p>
                    <p className="truncate text-sm font-semibold text-slate-900">{v.title}</p>
                    {active && v.description && <p className="mt-0.5 text-xs text-slate-500">{v.description}</p>}
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400 sm:text-xs">{done ? "Tonton lagi" : active ? "Ditonton" : "Terkunci"}</span>
                  </VideoReplay>
                ) : (
                  <div className="flex items-center gap-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${done ? "bg-emerald-500 text-white" : active ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-400"}`}>
                    {done ? <CheckCircle2 className="h-5 w-5" /> : locked ? <Lock className="h-4 w-4" /> : <PlayCircle className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Video {i + 1}</p>
                    <p className="truncate text-sm font-semibold text-slate-900">{v.title}</p>
                    {active && v.description && <p className="mt-0.5 text-xs text-slate-500">{v.description}</p>}
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400 sm:text-xs">{done ? "Tonton lagi" : active ? "Ditonton" : "Terkunci"}</span>
                  </div>
                )}
                {active && <div className="mt-4"><VideoPlayer videoId={v.id} kind={v.kind} url={v.url} youtubeId={v.youtubeId} title={v.title} /></div>}
              </Card>
            );
          })}
        </section>
      )}

      <AnalyticsSheet><AnalyticsSection affiliateId={aff.id} /></AnalyticsSheet>
      </div>
    </div>
  );
}
