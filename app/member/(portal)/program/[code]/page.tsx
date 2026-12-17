import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Search, MessageCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { normalizeWa } from "@/lib/utils";
import { fmtDate, fmtDateTime, number, rupiah } from "@/lib/format";
import { ParticipantTracking } from "@/components/affiliate/ParticipantTracking";
import { FunnelCard } from "@/components/affiliate/FunnelCard";
import { FUNNEL_LANGKAH, FUNNEL_RENTANG, memberFunnel } from "@/lib/services/funnel";
import { bdkConfigured, bdkMatching, syncBdkPrice, type BdkRow } from "@/lib/bdk";
import { FOLLOW_UP_LABEL, LEAD_PAY_LABEL } from "@/lib/services/lead";
import { Card, EmptyRow, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { CopyLink } from "../../../CopyLink";
import { deletePromoLink } from "../../../link-actions";
import { LinkForm } from "./LinkForm";
import { getLocale, getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("program");
  return { title: t("detail.metaTitle") };
}
export const dynamic = "force-dynamic";

const TABS = [
  { key: "all", label: "Semua" },
  { key: "unpaid", label: "Belum bayar" },
  { key: "waiting", label: "Waiting list" },
  { key: "paid", label: "Lunas" },
] as const;
const BDK_TABS = [
  { key: "all", label: "Semua" },
  { key: "belum", label: "Belum bayar" },
  { key: "verifikasi", label: "Menunggu verifikasi" },
  { key: "waiting", label: "Waiting list BP" },
  { key: "aktif", label: "Join BDK" },
] as const;
const bdkMatch = (r: BdkRow, k: string) =>
  k === "all" || (k === "belum" && (r.bayar === "BELUM" || r.bayar === "DITOLAK")) || (k === "verifikasi" && r.bayar === "VERIFIKASI") || (k === "waiting" && Boolean(r.waiting)) || (k === "aktif" && r.bayar === "AKTIF");
const TAB_STATUS: Record<string, string | undefined> = { unpaid: "UNPAID", waiting: "PENDING", paid: "PAID" };
const product_isBdk = (code: string) => decodeURIComponent(code).toUpperCase() === "BDK";
// Kunci terjemahan: program.detail.region.* dan program.detail.join.*
const WILAYAH = new Set(["jabodetabek", "luar_jabodetabek", "luar_negeri"]);
const JOIN = new Set(["webinar", "seminar", "keduanya"]);
const maskEmail = (e: string) => { const [u, d] = e.split("@"); return d ? `${u.slice(0, 2)}***@${d}` : e; };
const WaLink = ({ wa, title }: { wa: string; title: string }) => (
  <a href={`https://wa.me/${normalizeWa(wa)}`} target="_blank" rel="noopener noreferrer" title={title} className="inline-flex items-center gap-1 font-mono text-emerald-700 hover:underline"><MessageCircle className="h-3.5 w-3.5" />{wa}</a>
);

export default async function ProgramDetail({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ view?: string; q?: string; kat?: string }> }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const t = await getTranslations("program");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const waTitle = t("detail.waTitle");
  const { code } = await params;
  const { view: viewParam, q: qParam, kat: katParam } = await searchParams;
  const q = (qParam ?? "").trim().slice(0, 100).toLowerCase();
  const kat = ["A", "B", "C", "D", "none"].includes(katParam ?? "") ? katParam! : "";
  const isBdk = product_isBdk(code);
  const viewKeys = ["link", "pendaftar", "belum", "waiting", "jadwal", ...(isBdk ? ["video"] : [])];
  const view = viewKeys.includes(viewParam ?? "") ? viewParam! : "link";
  // Filter tabel pendaftar mengikuti tombol yang aktif.
  const tab = view === "belum" ? (isBdk ? "belum" : "unpaid") : view === "waiting" ? "waiting" : "all";

  if (product_isBdk(code)) await syncBdkPrice();
  const product = await prisma.product.findFirst({ where: { code: decodeURIComponent(code), status: "ACTIVE" } });
  if (!product) notFound();

  const now = new Date();
  // Funnel link BDK (klik → lihat LP → klik Daftar → buka form → mulai isi → kirim → bayar), hanya di tab Tracking peserta.
  const funnel = isBdk && view === "video" ? await memberFunnel(aff.id, aff.code).catch((e) => { console.error("[program funnel]", e); return null; }) : null;
  const [joined, links, visits, leads, schedules, myBookings, videos] = await Promise.all([
    // Membuka program otomatis mengambilnya, sehingga affiliate langsung bisa membuat link.
    prisma.affiliateProduct.upsert({ where: { affiliateId_productId: { affiliateId: aff.id, productId: product.id } }, update: {}, create: { affiliateId: aff.id, productId: product.id } }),
    prisma.affiliateLink.findMany({ where: { affiliateId: aff.id, productId: product.id }, orderBy: { createdAt: "asc" } }),
    prisma.referralVisit.groupBy({ by: ["utmSource"], where: { affiliateId: aff.id, productId: product.id, isCounted: true }, _count: true }),
    prisma.lead.findMany({
      where: { affiliateId: aff.id, productId: product.id }, orderBy: { createdAt: "desc" },
      select: { id: true, name: true, whatsapp: true, email: true, source: true, city: true, followUpStatus: true, paymentStatus: true, createdAt: true, referralVisit: { select: { utmSource: true } } },
    }),
    prisma.bpSchedule.findMany({
      where: { status: "SCHEDULED", startAt: { gte: now } }, orderBy: { startAt: "asc" }, take: 10,
      include: { _count: { select: { bookings: { where: { status: { not: "CANCELLED" } } } } } },
    }),
    prisma.bpBooking.findMany({ where: { affiliateId: aff.id }, orderBy: { createdAt: "desc" }, take: 15, include: { schedule: { select: { title: true, startAt: true } } } }),
    prisma.promoMaterial.count({ where: { kind: "VIDEO", isActive: true } }),
  ]);

  let bdk: BdkRow[] | null = null;
  if (product.code === "BDK" && bdkConfigured()) {
    try { bdk = await bdkMatching(aff.code, leads); } catch (e) { console.error("[bdk]", e); }
  }
  const bdkCount = (k: string) => (bdk ?? []).filter((r) => bdkMatch(r, k)).length;
  const bdkShown = (bdk ?? [])
    .filter((r) => bdkMatch(r, tab))
    .filter((r) => !kat || (kat === "none" ? !r.posisi : r.posisi?.toUpperCase() === kat))
    .filter((r) => !q || [r.nama, r.email, r.whatsapp].some((x) => x.toLowerCase().includes(q)))
    .slice(0, 200);

  const clicks = visits.reduce((s, v) => s + v._count, 0);
  const clicksBySource = new Map(visits.map((v) => [(v.utmSource ?? "").toLowerCase(), v._count]));
  const count = (st?: string) => leads.filter((l) => !st || l.paymentStatus === st).length;
  const shown = leads.filter((l) => !TAB_STATUS[tab] || l.paymentStatus === TAB_STATUS[tab]).slice(0, 100);
  const base = `/r/${aff.code}/${product.code}`;
  const linkPath = (source: string) => `${base}?utm_source=${encodeURIComponent(source)}&utm_medium=affiliate`;
  const leadsOf = (source: string) => leads.filter((l) => (l.referralVisit?.utmSource ?? "").toLowerCase() === source);
  const knownSources = new Set(links.map((l) => l.source));
  const otherSources = visits.filter((v) => !knownSources.has((v.utmSource ?? "").toLowerCase()));

  return (
    <div className="space-y-5">
      <Link href="/member/program" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> {t("detail.back")}</Link>

      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{product.name} <span className="font-mono text-sm font-normal text-slate-400">{product.code}</span></h1>
            <p className="mt-1 text-sm text-slate-600">{t.rich("detail.priceCommission", { price: rupiah(product.price), pct: Number(product.commissionPercent), b: (c) => <b>{c}</b> })}</p>
            {product.description && <p className="mt-2 whitespace-pre-line text-sm text-slate-500">{product.description}</p>}
          </div>
        </div>
      </Card>

      {/* Ringkasan: angka utama (join/lunas) besar, sisanya satu baris rapi. Ketuk untuk membuka daftar terkait. */}
      {(() => {
        const utama = { label: bdk ? t("detail.stat.joinBdk") : t("detail.stat.paid"), v: bdk ? bdkCount("aktif") : count("PAID"), href: "?view=pendaftar" };
        const sel = [
          { label: t("detail.stat.clicks"), v: clicks, href: "?view=link" },
          { label: t("detail.stat.unpaid"), v: bdk ? bdkCount("belum") : count("UNPAID"), href: "?view=belum", warn: true },
          bdk ? { label: t("detail.stat.bpSchedule"), v: bdk.filter((r) => r.jadwal).length, href: "?view=video" } : { label: t("detail.stat.signups"), v: leads.length, href: "?view=pendaftar" },
          { label: t("detail.stat.waiting"), v: bdk ? bdkCount("waiting") : count("PENDING"), href: "?view=waiting" },
        ];
        const konv = clicks > 0 ? Math.min(100, Math.round((utama.v / clicks) * 100)) : null;
        return (
          <div className="dcard dark-edge overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-card lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,3fr)]">
            <Link href={utama.href} scroll={false} className="flex items-end justify-between gap-3 px-4 py-4 transition-colors hover:bg-slate-50 lg:flex-col lg:items-start lg:justify-center lg:border-r lg:border-slate-100">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-ink-500"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {utama.label}</p>
                <p className="mt-1 text-[32px] font-semibold leading-none tracking-tight tabular-nums text-ink">{number(utama.v, locale)}<span className="ml-1.5 text-sm font-normal text-ink-500">{t("detail.stat.people")}</span></p>
              </div>
              {konv !== null && <p className="text-right text-xs text-ink-500 lg:text-left">{t.rich("detail.stat.ofClicks", { pct: konv, b: (c) => <b className="font-semibold text-ink">{c}</b> })}</p>}
            </Link>
            <div className="grid grid-cols-4 border-t border-slate-100 lg:border-t-0">
              {sel.map((x, i) => (
                <Link key={x.label} href={x.href} scroll={false} className={`min-w-0 px-2 py-3 text-center transition-colors hover:bg-slate-50 lg:px-4 lg:py-4 lg:text-left ${i > 0 ? "border-l border-slate-100" : ""}`}>
                  <p className="flex items-center justify-center gap-1 text-[11px] leading-tight text-ink-500 lg:justify-start lg:text-xs">
                    {x.warn && x.v > 0 && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />}
                    <span className="truncate">{x.label}</span>
                  </p>
                  <p className={`mt-1 text-lg font-semibold tabular-nums leading-none lg:text-xl ${x.v > 0 ? "text-ink" : "text-slate-300"}`}>{number(x.v, locale)}</p>
                </Link>
              ))}
            </div>
          </div>
        );
      })()}

      <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label={t("detail.tabsLabel")}>
        {[
          { key: "link", label: t("detail.tab.link"), n: null },
          { key: "pendaftar", label: t("detail.tab.signups"), n: bdk ? bdk.length : leads.length },
          { key: "belum", label: t("detail.tab.unpaid"), n: bdk ? bdkCount("belum") : count("UNPAID") },
          { key: "waiting", label: bdk ? t("detail.tab.waitingBp") : t("detail.tab.waiting"), n: bdk ? bdkCount("waiting") : count("PENDING") },
          { key: "jadwal", label: t("detail.tab.bpSchedule"), n: null },
          ...(isBdk ? [{ key: "video", label: t("detail.tab.tracking"), n: null }] : []),
        ].map((t) => (
          <Link key={t.key} href={`?view=${t.key}`} scroll={false} className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${view === t.key ? "border-transparent logo-grad-bar text-white" : "border-slate-200/80 bg-white text-ink-700 hover:border-slate-300"}`}>
            {t.label}{t.n !== null && <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${view === t.key ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{t.n}</span>}
          </Link>
        ))}
      </nav>

      {/* Link promosi + tracking */}
      {view === "link" && (
      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{t("detail.links.title")}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{t("detail.links.subtitle")}</p>
        {!joined ? (
          <p className="mt-3 rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">{t("detail.links.joinFirst")}</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200/80 bg-slate-50 p-3">
              <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-700">{t("detail.links.mainLink")}</p><p className="truncate font-mono text-xs text-slate-500">{base}</p></div>
              <CopyLink path={base} />
            </div>
            <LinkForm productId={product.id} />
            <Table>
              <THead><tr><Th>{t("detail.links.colLink")}</Th><Th className="text-right">{t("detail.links.colClicks")}</Th><Th className="text-right">{t("detail.links.colSignups")}</Th><Th className="text-right">{t("detail.links.colPaid")}</Th><Th className="text-right">{t("detail.links.colAction")}</Th></tr></THead>
              <tbody>
                {links.length === 0 && <EmptyRow colSpan={5} text={t("detail.links.empty")} />}
                {links.map((l) => {
                  const ls = leadsOf(l.source);
                  return (
                    <tr key={l.id}>
                      <Td><span className="block font-medium text-slate-900">{l.label}</span><span className="block max-w-[9rem] truncate sm:max-w-xs font-mono text-[11px] text-slate-400">{linkPath(l.source)}</span></Td>
                      <Td className="text-right">{number(clicksBySource.get(l.source) ?? 0, locale)}</Td>
                      <Td className="text-right">{number(ls.length, locale)}</Td>
                      <Td className="text-right">{number(ls.filter((x) => x.paymentStatus === "PAID").length, locale)}</Td>
                      <Td>
                        <div className="flex items-center justify-end gap-1.5">
                          <CopyLink path={linkPath(l.source)} />
                          <ActionButton action={deletePromoLink} fields={{ id: l.id }} label={t("detail.links.delete")} variant="danger" confirm={t("detail.links.deleteConfirm", { label: l.label })} />
                        </div>
                      </Td>
                    </tr>
                  );
                })}
                {otherSources.map((v) => (
                  <tr key={v.utmSource ?? "-"} className="text-slate-500">
                    <Td className="text-xs">{v.utmSource ? t("detail.links.source", { source: v.utmSource }) : t("detail.links.noSource")}</Td>
                    <Td className="text-right">{number(v._count, locale)}</Td>
                    <Td className="text-right">{number(leadsOf((v.utmSource ?? "").toLowerCase()).length, locale)}</Td>
                    <Td className="text-right">{number(leadsOf((v.utmSource ?? "").toLowerCase()).filter((x) => x.paymentStatus === "PAID").length, locale)}</Td>
                    <Td />
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        {videos > 0 && <p className="mt-3 text-xs text-slate-500">{t.rich("detail.links.needMaterials", { link: (c) => <Link href={`/member/tools/amunisi#p${product.id}`} className="font-medium text-brand-600 hover:underline">{c}</Link> })}</p>}
      </Card>
      )}

      {/* Data pendaftar */}
      {(view === "pendaftar" || view === "belum" || view === "waiting") && (bdk ? (
        <Card className="p-4">
          <h2 className="text-[15px] font-semibold text-slate-900">{view === "belum" ? t("detail.bdk.titleUnpaid") : view === "waiting" ? t("detail.bdk.titleWaiting") : t("detail.bdk.title")}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{t("detail.bdk.subtitle")}</p>
          <form method="get" className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input type="hidden" name="view" value={view} />
            <div className="flex h-12 shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 focus-within:border-primary sm:h-10 sm:flex-1"><Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input name="q" defaultValue={qParam ?? ""} placeholder={t("detail.bdk.searchPlaceholder")} className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400 sm:text-sm" />
            </div>
            <select name="kat" defaultValue={kat} className="h-12 rounded-full border border-slate-200 bg-white px-4 text-base text-ink-700 sm:h-10 sm:text-sm">
              <option value="">{t("detail.bdk.allCategories")}</option>
              {["A", "B", "C", "D"].map((k) => <option key={k} value={k}>{t("detail.bdk.category", { k })}</option>)}
              <option value="none">{t("detail.bdk.notChosen")}</option>
            </select>
            <button type="submit" className="h-12 shrink-0 rounded-full logo-grad-bar px-5 text-sm font-semibold text-white sm:h-10">{tc("search")}</button>
          </form>
          <p className="mt-2 text-[11px] text-slate-400">{t("detail.bdk.count", { count: bdkShown.length })}</p>

          <Table className="mt-2">
            <THead><tr>
              <Th>{t("detail.bdk.col.name")}</Th><Th>WhatsApp</Th><Th>Email</Th><Th>{t("detail.bdk.col.region")}</Th><Th>{t("detail.bdk.col.domicile")}</Th><Th>{t("detail.bdk.col.city")}</Th><Th>{t("detail.bdk.col.job")}</Th><Th>{t("detail.bdk.col.access")}</Th><Th>{t("detail.bdk.col.joinStatus")}</Th>
              <Th>{t("detail.bdk.col.idea")}</Th><Th>{t("detail.bdk.col.income")}</Th><Th>{t("detail.bdk.col.goal")}</Th><Th>{t("detail.bdk.col.infoSource")}</Th><Th>{t("detail.bdk.col.linkSource")}</Th><Th>{t("detail.bdk.col.signupDate")}</Th><Th>{t("detail.bdk.col.position")}</Th>
              <Th>{t("detail.bdk.col.consultSchedule")}</Th><Th>{t("detail.bdk.col.followUpConsult")}</Th><Th>{t("detail.bdk.col.waitingBp")}</Th><Th>{t("detail.bdk.col.video")}</Th>
            </tr></THead>
            <tbody>
              {bdkShown.length === 0 && <EmptyRow colSpan={20} text={t("detail.noData")} />}
              {bdkShown.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap font-medium text-slate-900">{r.nama}</Td>
                  <Td className="whitespace-nowrap text-xs"><WaLink wa={r.whatsapp} title={waTitle} /></Td>
                  <Td className="whitespace-nowrap text-xs">{maskEmail(r.email)}</Td>
                  <Td className="whitespace-nowrap text-xs">{WILAYAH.has(r.wilayah) ? t(`detail.region.${r.wilayah}`) : "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.provinsi}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.kabupaten}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.pekerjaan || "-"}</Td>
                  <Td><StatusBadge status={r.bayar === "AKTIF" ? "PAID" : r.bayar === "VERIFIKASI" ? "PENDING" : r.bayar === "DITOLAK" ? "FAILED" : "UNPAID"} label={r.bayar === "AKTIF" ? tc("active") : t(`bdkPay.${r.bayar}`)} /></Td>
                  <Td className="whitespace-nowrap text-xs">{JOIN.has(r.eventStatus) ? t(`detail.join.${r.eventStatus}`) : t("detail.join.none")}</Td>
                  <Td className="min-w-[160px] text-xs">{r.ide || "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.pendapatan || "-"}</Td>
                  <Td className="min-w-[220px] max-w-[300px] text-xs">{r.tujuan || "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.sumber || "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.source || "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{fmtDateTime(r.createdAt, locale)}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.posisi || t("detail.bdk.notYet")}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.jadwal ?? t("detail.bdk.notYet")}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.konsultasi ? fmtDate(r.konsultasi, locale) : t("detail.bdk.notYet")}</Td>
                  <Td className="whitespace-nowrap text-xs capitalize">{r.waiting ?? "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.videoSelesai ? t("detail.bdk.done") : `${r.videoPersen}%`}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="mt-2 text-[11px] text-slate-400">{t("detail.bdk.footnote")}</p>
        </Card>
      ) : (
      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{t("detail.leads.title")}</h2>
        <Table className="mt-3">
          <THead><tr><Th>{t("detail.leads.colName")}</Th><Th>WhatsApp</Th><Th>{t("detail.leads.colCity")}</Th><Th>{t("detail.leads.colSource")}</Th><Th>{t("detail.leads.colFollowUp")}</Th><Th>{t("detail.leads.colPayment")}</Th><Th>{t("detail.leads.colDate")}</Th></tr></THead>
          <tbody>
            {shown.length === 0 && <EmptyRow colSpan={7} text={t("detail.noData")} />}
            {shown.map((l) => (
              <tr key={l.id}>
                <Td className="font-medium text-slate-900">{l.name}</Td>
                <Td className="whitespace-nowrap text-xs"><WaLink wa={l.whatsapp} title={waTitle} /></Td>
                <Td className="text-xs">{l.city ?? "-"}</Td>
                <Td className="text-xs">{l.referralVisit?.utmSource ?? "-"}</Td>
                <Td className="text-xs">{t.has(`followUp.${l.followUpStatus}`) ? t(`followUp.${l.followUpStatus}`) : FOLLOW_UP_LABEL[l.followUpStatus]}</Td>
                <Td><StatusBadge status={l.paymentStatus === "PAID" ? "PAID" : l.paymentStatus} label={t.has(`leadPay.${l.paymentStatus}`) ? t(`leadPay.${l.paymentStatus}`) : LEAD_PAY_LABEL[l.paymentStatus]} /></Td>
                <Td className="whitespace-nowrap text-xs">{fmtDate(l.createdAt, locale)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="mt-2 text-[11px] text-slate-400">{t("detail.leads.footnote")}</p>
      </Card>
      ))}

      {/* Tracking perjalanan peserta BDK */}
      {view === "video" && (funnel || bdk) && (
        <div className="space-y-4">
          {funnel && <FunnelCard data={funnel} langkah={FUNNEL_LANGKAH} rentang={FUNNEL_RENTANG} />}
          {bdk && <ParticipantTracking bdk={bdk} />}
        </div>
      )}

      {/* Business presentation */}
      {view === "jadwal" && (
      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{t("detail.bp.title")}</h2>
        <Table className="mt-3">
          <THead><tr><Th>{t("detail.bp.colEvent")}</Th><Th>{t("detail.bp.colSchedule")}</Th><Th>{t("detail.bp.colPlace")}</Th><Th>{t("detail.bp.colOfficer")}</Th><Th className="text-right">{t("detail.bp.colFilled")}</Th></tr></THead>
          <tbody>
            {schedules.length === 0 && <EmptyRow colSpan={5} text={t("detail.bp.empty")} />}
            {schedules.map((s) => (
              <tr key={s.id}>
                <Td className="font-medium text-slate-900">{s.title}</Td>
                <Td className="whitespace-nowrap text-xs">{fmtDateTime(s.startAt, locale)}</Td>
                <Td className="text-xs">{s.isOnline ? t("detail.bp.online") : s.location ?? "-"}</Td>
                <Td className="text-xs">{s.officer}</Td>
                <Td className="text-right text-xs">{s._count.bookings} / {s.capacity}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        {myBookings.length > 0 && (
          <>
            <h3 className="mt-5 text-sm font-semibold text-slate-900">{t("detail.bp.myParticipants")}</h3>
            <Table className="mt-2">
              <THead><tr><Th>{t("detail.bp.colName")}</Th><Th>{t("detail.bp.colSchedule")}</Th><Th>{t("detail.bp.colStatus")}</Th><Th>{t("detail.bp.colResult")}</Th></tr></THead>
              <tbody>
                {myBookings.map((b) => (
                  <tr key={b.id}>
                    <Td className="font-medium text-slate-900">{b.name}</Td>
                    <Td className="text-xs">{b.schedule.title} · {fmtDateTime(b.schedule.startAt, locale)}</Td>
                    <Td className="text-xs">{b.status}</Td>
                    <Td className="text-xs">{b.result ?? "-"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </>
        )}
      </Card>
      )}
    </div>
  );
}
