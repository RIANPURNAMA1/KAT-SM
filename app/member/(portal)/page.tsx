import Link from "next/link";
import { MainDashboardPanel } from "@/components/affiliate/MainDashboardPanel";
import { ComingSoonTile } from "@/components/affiliate/ComingSoonTile";
import { type LucideIcon, BarChart3, Briefcase, CalendarDays, Clock, FileText, Trophy, Lock, CheckCircle2, UserRound, PlayCircle, MessageCircle, FolderOpen, XCircle, PauseCircle, ShoppingCart, Coins, Wallet, MapPin, Wrench } from "lucide-react";
import { EventButton } from "@/components/affiliate/OfferSlide";
import { QuickActionsSheet } from "@/components/affiliate/QuickActionsSheet";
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
import { FUNNEL_LANGKAH, FUNNEL_RENTANG, memberFunnel } from "@/lib/services/funnel";
import { FunnelCard } from "@/components/affiliate/FunnelCard";
import { EventThumb } from "@/components/affiliate/EventThumb";
import { categoryLabels } from "@/lib/services/event-category";
import { CopyLink } from "../CopyLink";
import { AnalyticsSection } from "../AnalyticsSection";
import { AnalyticsSheet } from "../AnalyticsSheet";
import { NewMemberPopup } from "@/components/affiliate/NewMemberPopup";
import { getOnboarding } from "@/lib/services/onboarding";
import { joinProduct, leaveProduct } from "../actions";
import { getLocale, getTranslations } from "next-intl/server";
import { intlLocale } from "@/i18n/config";

export async function generateMetadata() {
  const t = await getTranslations("dashboard");
  return { title: t("metaTitle") };
}
export const dynamic = "force-dynamic";

const VIEW = {
  PENDING: { icon: Clock, tone: "bg-amber-50 text-amber-500" },
  REJECTED: { icon: XCircle, tone: "bg-rose-50 text-rose-500" },
  SUSPENDED: { icon: PauseCircle, tone: "bg-slate-100 text-slate-500" },
  INACTIVE: { icon: PauseCircle, tone: "bg-slate-100 text-slate-500" },
} as const;

export default async function AffiliateHome() {
  const EVENT_CATEGORY_LABEL = await categoryLabels();
  const t = await getTranslations("dashboard");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const il = intlLocale(locale);
  const aff = (await getCurrentAffiliate())!;

  if (aff.status !== "APPROVED") {
    const vKey = (aff.status in VIEW ? aff.status : "PENDING") as keyof typeof VIEW;
    const v = VIEW[vKey];
    const Icon = v.icon;
    return (
      <div className="mx-auto max-w-lg rounded-md border border-slate-200/70 bg-white p-8 text-center shadow-card">
        <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${v.tone}`}><Icon className="h-8 w-8" /></span>
        <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900">{t(`status.${vKey}.title`)}</h1>
        <p className="mt-2 text-sm text-slate-500">{t("status.hello", { name: aff.name })} {t(`status.${vKey}.text`)}</p>
        {aff.statusReason && (
          <p className="mt-4 rounded-md border border-slate-100 bg-slate-50 p-3 text-left text-xs text-slate-600">{t("status.adminNote", { note: aff.statusReason })}</p>
        )}
      </div>
    );
  }

  const ob = await getOnboarding(aff.id);
  const total = ob.videos.length;
  const allDone = total === 0 || ob.doneCount >= total;
  // Video aktif = video pertama yang belum selesai.
  const currentIdx = ob.videos.findIndex((v) => !ob.doneIds.has(v.id));

  const [upcoming, joinData, balances, eventSales, claimableIds, payout, funnel] = await Promise.all([
    prisma.event.findMany({ where: { status: "PUBLISHED", startAt: { gte: new Date() } }, orderBy: { startAt: "asc" }, take: 6, select: { id: true, name: true, startAt: true, location: true, category: true, bannerUrl: true } }),
    joinProgramData(aff.id, aff.code),
    getBalances(aff.id),
    // Saldo Event = hasil penjualan tiket lunas lewat kuota affiliate yang belum diklaim (klaim dibuka setelah event selesai).
    eventSaldo(aff.id),
    claimableEvents(aff.id),
    prisma.affiliate.findUnique({ where: { id: aff.id }, select: { payoutType: true, payoutProvider: true, payoutAccount: true, payoutName: true } }),
    // Funnel link BDK: klik → lihat LP → klik Daftar → buka form → mulai isi → kirim → bayar
    memberFunnel(aff.id, aff.code).catch((e) => { console.error("[member funnel]", e); return null; }),
  ]);
  const bal = totalOf(balances);
  const balanceData = {
    program: { balance: bal.available, lines: [{ label: t("home.totalCommission"), amount: bal.credited }, { label: t("home.usedForAds"), amount: bal.allocated + bal.spent }] },
    event: { balance: eventSales.unclaimed, tickets: eventSales.unclaimedTickets + eventSales.claimedTickets, claimable: claimableIds.length > 0 && eventSales.pendingAmount === 0, pending: eventSales.pendingAmount,
      payout: payout?.payoutAccount ? { type: payout.payoutType === "EWALLET" ? ("EWALLET" as const) : ("BANK" as const), provider: payout.payoutProvider ?? "", account: payout.payoutAccount, name: payout.payoutName ?? "" } : null },
  };
  const shortcuts: { label: string; icon: LucideIcon; href: string; tone: string; external?: boolean; disabled?: boolean; img?: string; soon?: boolean }[] = [
    { label: t("shortcuts.groupMember"), icon: MessageCircle, href: ob.groupUrl ?? "#", tone: "bg-emerald-500 text-white", external: true, disabled: !ob.groupUrl },
    // Belum ada video selamat datang maupun program → Coming soon; bila sudah ada, buka halaman SM-Class
    { label: t("shortcuts.smClass"), icon: FolderOpen, href: "/member/sm-class", tone: "bg-amber-500 text-white", soon: !ob.smClassReady },
    { label: t("shortcuts.program"), icon: Briefcase, href: "/member/program", tone: "bg-primary text-white" },
    { label: t("shortcuts.event"), icon: CalendarDays, href: "/member/events", tone: "bg-rose-500 text-white" },
    { label: t("shortcuts.tools"), icon: Wrench, href: "/member/tools", tone: "bg-violet-600 text-white" },
    { label: t("shortcuts.adsReport"), icon: BarChart3, href: "/member/laporan-iklan", tone: "bg-sky-600 text-white", soon: true },
    { label: t("shortcuts.eformEnagic"), icon: FileText, href: ob.eformUrl ?? "#", tone: "bg-white text-primary !ring-slate-200", external: true, disabled: !ob.eformUrl, img: "/logo-enegic.png", soon: true },
    { label: t("shortcuts.enagicRank"), icon: Trophy, href: ob.rankUrl ?? "#", tone: "bg-white text-primary !ring-slate-200", external: true, disabled: !ob.rankUrl, img: "/logo-enegic.png", soon: true },
  ];
  const dl = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;
  const day = (d: Date) => d.toLocaleDateString(il, { timeZone: "Asia/Jakarta", day: "numeric" });
  const mon = (d: Date) => d.toLocaleDateString(il, { timeZone: "Asia/Jakarta", month: "short" });
  // Link promosi program teratas untuk tombol "Bagikan" di lembar aksi cepat
  const topProgram = joinData.programs.find((r) => r.code);
  const topLink = aff.code && topProgram ? { path: `/r/${aff.code}/${topProgram.code}`, label: t("home.promoLink", { name: topProgram.name }) } : null;
  const Head = ({ title, href, label = tc("viewAll") }: { title: string; href?: string; label?: string }) => (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-[17px] font-semibold tracking-tight text-ink max-lg:text-[16px] max-lg:font-bold">{title}</h2>
      {href && <Link href={href} className="text-[13px] font-medium text-primary max-lg:text-[12.5px] max-lg:font-semibold">{label}</Link>}
    </div>
  );
  return (
    <div className="mdash space-y-4">
      {/* ===== Mobile: hero biru (saldo + aksi) menyambung header ===== */}
      <div className="logo-grad-hero relative -mx-4 -mt-[4.75rem] rounded-b-[36px] px-5 pb-[4.5rem] pt-[5rem] lg:hidden">
        {/* Hiasan dibungkus overflow-hidden agar dropdown pencarian tidak terpotong */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-b-[36px]">
          <span className="absolute -right-16 top-24 h-52 w-52 rounded-full bg-white/[.07]" />
          <span className="absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-white/[.05]" />
        </div>
        {/* Cari fitur di paling atas; z-30 supaya hasil pencarian tampil di atas kartu menu */}
        <FeatureSearch variant="pill" className="relative z-30 mb-5" />
        <div className="relative">
          {/* Angka utama hero: total peserta join (program & event) */}
          <p className="text-[12px] font-medium text-white/70">{t("home.totalJoin")}</p>
          <p className="mt-1 truncate text-[34px] font-bold leading-tight tracking-tight text-white">{number(joinData.total, locale)}<span className="ml-1.5 text-[14px] font-semibold text-white/70">{t("home.people")}</span></p>
          <div className="mt-5 flex gap-2.5">
            <EventButton event="open-analytics" label={t("home.analyticsDashboard")}
              className="shine-edge shine-white relative inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 text-[13px] font-semibold text-white active:scale-95">
              <BarChart3 className="h-4 w-4" /> {t("home.analytics")}
            </EventButton>
            <EventButton event="toggle-main-dashboard" label={t("home.leaderboard")}
              className="shine-edge shine-white relative inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#F4B92B_0%,#D9940A_100%)] text-[13px] font-semibold text-[#3B2A05] shadow-[0_10px_20px_-10px_rgba(160,100,0,.75),inset_0_1px_0_rgba(255,255,255,.35)] active:scale-95">
              <Trophy className="h-4 w-4" /> {t("home.leaderboard")}
            </EventButton>
            <QuickActionsSheet code={aff.code} sharePath={topLink?.path ?? null} shareLabel={topLink?.label} />
          </div>
        </div>
      </div>

      {/* Konten utama */}
      <div className="dash-sheet-root space-y-4 max-lg:!mt-0 max-lg:pb-4">
      <MainDashboardPanel />
      {!allDone && <NewMemberPopup name={aff.name.split(/\s+/)[0]} href="/member/sm-class/video" />}
      <div className="!mt-0 space-y-6 lg:hidden">
        {/* Kartu menu: menumpang di atas hero, ikon bulat lembut */}
        <section className="dcard relative -mt-14 rounded-[28px] border border-white/70 bg-white/60 px-4 pb-5 pt-4 shadow-[0_18px_40px_-22px_rgba(15,23,42,.35),inset_0_1px_0_rgba(255,255,255,.9)] backdrop-blur-xl backdrop-saturate-150">
          <Head title={t("home.quickMenu")} href="/member/bantuan" label={t("home.help")} />
          <div className="grid grid-cols-4 gap-x-2 gap-y-4">
            {shortcuts.map((sc) => {
              const glyph = sc.img /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={sc.img} alt="" className="h-6 w-6 object-contain" /> : <sc.icon className="h-[22px] w-[22px]" strokeWidth={1.8} />;
              if (sc.soon) return <ComingSoonTile key={sc.label} variant="circle" label={sc.label} icon={glyph} />;
              const body = (
                <>
                  <span className={`btn-3d grid h-[52px] w-[52px] place-items-center rounded-full text-primary ${sc.disabled ? "opacity-40" : ""}`}>{glyph}</span>
                  <span className="line-clamp-2 w-full text-center text-[11px] font-medium leading-[1.2] text-slate-700">{sc.label}</span>
                </>
              );
              const cls = "flex min-w-0 flex-col items-center gap-2";
              if (sc.disabled) return <span key={sc.label} title={t("home.linkNotSet")} className={`${cls} cursor-not-allowed`}>{body}</span>;
              return sc.external
                ? <a key={sc.label} href={sc.href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>
                : <Link key={sc.label} href={sc.href} className={cls}>{body}</Link>;
            })}
          </div>
        </section>

        <JoinProgramCard data={joinData} />

        {/* Event mendatang: kartu sederhana seperti semula (geser horizontal).
            Poster tidak dipotong (object-contain); tanggal di pojok kiri atas. */}
        {upcoming.length > 0 && (
          <section className="rv" style={dl(120)}>
            <Head title={t("home.upcomingEvents")} href="/member/events" />
            <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-2">
              {upcoming.map((e) => (
                <Link key={e.id} href={`/member/events/${e.id}`} className="flex w-[46%] min-w-[156px] max-w-[200px] shrink-0 snap-start flex-col dcard rounded-[22px] border border-[#E8EDF7] bg-white p-2 shadow-card transition active:scale-[.98]">
                  {/* Bingkai mengikuti rasio asli gambar: gambar memenuhi bingkai tanpa terpotong & tanpa ruang kosong */}
                  <div className="relative overflow-hidden rounded-xl bg-slate-100">
                    {e.bannerUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={e.bannerUrl} alt={e.name} className="block h-auto w-full" />
                    ) : (
                      <div className="[&>*]:!aspect-[5/4]"><EventThumb url={null} name={e.name} /></div>
                    )}
                    <span className="absolute left-2 top-2 rounded-lg bg-primary px-2 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_10px_-4px_rgba(23,137,209,.8)]">
                      {day(e.startAt)} {mon(e.startAt)}
                    </span>
                  </div>
                  <div className="px-1 pb-1 pt-2.5">
                    <p className="truncate text-[10.5px] font-semibold text-rose-500">{EVENT_CATEGORY_LABEL[e.category]}</p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3 shrink-0 text-amber-400" />
                      {e.startAt.toLocaleTimeString(il, { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} {tc("wib")}
                    </p>
                    <p className="mt-1 line-clamp-2 min-h-[2.5em] text-[13px] font-semibold leading-snug tracking-tight text-slate-900">{e.name}</p>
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
          {funnel && <FunnelCard data={funnel} langkah={FUNNEL_LANGKAH} rentang={FUNNEL_RENTANG} />}
          <CompactBalance data={balanceData} />
        </div>
      </div>

      {/* ===== Desktop ===== */}
      <div className="stagger hidden space-y-7 lg:block">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200/70 pb-4">
          <div>
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">{t("home.welcome", { name: aff.name.split(/\s+/)[0] })}</h1>
            <p className="mt-1 text-sm text-ink-500">{t("home.welcomeSub")}</p>
          </div>
          {aff.code && <span className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs text-ink-500">{t("home.memberCode")} <b className="ml-1 font-mono text-sm text-ink">{aff.code}</b></span>}
        </div>
        <div className="flex max-w-3xl flex-wrap items-center gap-2.5">
          <FeatureSearch className="min-w-[260px] max-w-xl flex-1" />
          <EventButton event="toggle-main-dashboard" label={t("home.leaderboard")}
            className="shine-edge shine-white relative inline-flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-white shadow-soft active:scale-95">
            <Trophy className="h-[18px] w-[18px]" /> {t("home.leaderboard")}
          </EventButton>
        </div>
        <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_390px]">
          <div className="min-w-0 space-y-7">
            <JoinProgramCard data={joinData} />
            {joinData.bdkRows && <ParticipantTracking bdk={joinData.bdkRows} />}
            {funnel && <FunnelCard data={funnel} langkah={FUNNEL_LANGKAH} rentang={FUNNEL_RENTANG} />}
          </div>
          <aside className="min-w-0 space-y-7">
            <CompactBalance data={balanceData} />
            <PromoLinksCard affiliateId={aff.id} code={aff.code} single />
          </aside>
        </div>
      </div>

      <AnalyticsSheet><AnalyticsSection affiliateId={aff.id} /></AnalyticsSheet>
      </div>
    </div>
  );
}
