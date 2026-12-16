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
import { bdkConfigured, bdkMatching, syncBdkPrice, BDK_BAYAR_LABEL, type BdkRow } from "@/lib/bdk";
import { FOLLOW_UP_LABEL, LEAD_PAY_LABEL } from "@/lib/services/lead";
import { Card, EmptyRow, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { CopyLink } from "../../../CopyLink";
import { deletePromoLink } from "../../../link-actions";
import { LinkForm } from "./LinkForm";

export const metadata = { title: "Detail Program" };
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
const WILAYAH: Record<string, string> = { jabodetabek: "Jabodetabek", luar_jabodetabek: "Luar Jabodetabek", luar_negeri: "Luar Negeri" };
const JOIN: Record<string, string> = { webinar: "Webinar", seminar: "Seminar", keduanya: "Webinar & Seminar" };
const maskEmail = (e: string) => { const [u, d] = e.split("@"); return d ? `${u.slice(0, 2)}***@${d}` : e; };
const WaLink = ({ wa }: { wa: string }) => (
  <a href={`https://wa.me/${normalizeWa(wa)}`} target="_blank" rel="noopener noreferrer" title="Chat via WhatsApp untuk follow up" className="inline-flex items-center gap-1 font-mono text-emerald-700 hover:underline"><MessageCircle className="h-3.5 w-3.5" />{wa}</a>
);

export default async function ProgramDetail({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ view?: string; q?: string; kat?: string }> }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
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
      <Link href="/member/program" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Program</Link>

      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{product.name} <span className="font-mono text-sm font-normal text-slate-400">{product.code}</span></h1>
            <p className="mt-1 text-sm text-slate-600">Harga {rupiah(product.price)} · Komisi <b>{Number(product.commissionPercent)}%</b></p>
            {product.description && <p className="mt-2 whitespace-pre-line text-sm text-slate-500">{product.description}</p>}
          </div>
        </div>
      </Card>

      {/* Ringkasan: angka utama (join/lunas) besar, sisanya satu baris rapi. Ketuk untuk membuka daftar terkait. */}
      {(() => {
        const utama = { label: bdk ? "Join BDK" : "Lunas", v: bdk ? bdkCount("aktif") : count("PAID"), href: "?view=pendaftar" };
        const sel = [
          { label: "Klik", v: clicks, href: "?view=link" },
          { label: "Belum bayar", v: bdk ? bdkCount("belum") : count("UNPAID"), href: "?view=belum", warn: true },
          bdk ? { label: "Jadwal BP", v: bdk.filter((r) => r.jadwal).length, href: "?view=video" } : { label: "Pendaftar", v: leads.length, href: "?view=pendaftar" },
          { label: bdk ? "Waiting list" : "Waiting list", v: bdk ? bdkCount("waiting") : count("PENDING"), href: "?view=waiting" },
        ];
        const konv = clicks > 0 ? Math.min(100, Math.round((utama.v / clicks) * 100)) : null;
        return (
          <div className="dcard dark-edge overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-card lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,3fr)]">
            <Link href={utama.href} scroll={false} className="flex items-end justify-between gap-3 px-4 py-4 transition-colors hover:bg-slate-50 lg:flex-col lg:items-start lg:justify-center lg:border-r lg:border-slate-100">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-ink-500"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {utama.label}</p>
                <p className="mt-1 text-[32px] font-semibold leading-none tracking-tight tabular-nums text-ink">{number(utama.v)}<span className="ml-1.5 text-sm font-normal text-ink-500">orang</span></p>
              </div>
              {konv !== null && <p className="text-right text-xs text-ink-500 lg:text-left"><b className="font-semibold text-ink">{konv}%</b> dari klik</p>}
            </Link>
            <div className="grid grid-cols-4 border-t border-slate-100 lg:border-t-0">
              {sel.map((x, i) => (
                <Link key={x.label} href={x.href} scroll={false} className={`min-w-0 px-2 py-3 text-center transition-colors hover:bg-slate-50 lg:px-4 lg:py-4 lg:text-left ${i > 0 ? "border-l border-slate-100" : ""}`}>
                  <p className="flex items-center justify-center gap-1 text-[11px] leading-tight text-ink-500 lg:justify-start lg:text-xs">
                    {x.warn && x.v > 0 && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />}
                    <span className="truncate">{x.label}</span>
                  </p>
                  <p className={`mt-1 text-lg font-semibold tabular-nums leading-none lg:text-xl ${x.v > 0 ? "text-ink" : "text-slate-300"}`}>{number(x.v)}</p>
                </Link>
              ))}
            </div>
          </div>
        );
      })()}

      <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Tampilan program">
        {[
          { key: "link", label: "Buat link", n: null },
          { key: "pendaftar", label: "Data pendaftar", n: bdk ? bdk.length : leads.length },
          { key: "belum", label: "Belum bayar", n: bdk ? bdkCount("belum") : count("UNPAID") },
          { key: "waiting", label: bdk ? "Waiting list BP" : "Waiting list", n: bdk ? bdkCount("waiting") : count("PENDING") },
          { key: "jadwal", label: "Jadwal Business Presentation", n: null },
          ...(isBdk ? [{ key: "video", label: "Tracking peserta", n: null }] : []),
        ].map((t) => (
          <Link key={t.key} href={`?view=${t.key}`} scroll={false} className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${view === t.key ? "border-transparent logo-grad-bar text-white" : "border-slate-200/80 bg-white text-ink-700 hover:border-slate-300"}`}>
            {t.label}{t.n !== null && <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${view === t.key ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{t.n}</span>}
          </Link>
        ))}
      </nav>

      {/* Link promosi + tracking */}
      {view === "link" && (
      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Link promosi & tracking</h2>
        <p className="mt-0.5 text-xs text-slate-500">Buat link berbeda untuk tiap platform agar Anda tahu platform mana yang paling menghasilkan.</p>
        {!joined ? (
          <p className="mt-3 rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">Ambil program ini dulu untuk membuat link promosi.</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200/80 bg-slate-50 p-3">
              <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-slate-700">Link utama</p><p className="truncate font-mono text-xs text-slate-500">{base}</p></div>
              <CopyLink path={base} />
            </div>
            <LinkForm productId={product.id} />
            <Table>
              <THead><tr><Th>Link</Th><Th className="text-right">Klik</Th><Th className="text-right">Pendaftar</Th><Th className="text-right">Lunas</Th><Th className="text-right">Aksi</Th></tr></THead>
              <tbody>
                {links.length === 0 && <EmptyRow colSpan={5} text="Belum ada link promosi. Buat dengan nama platform di atas." />}
                {links.map((l) => {
                  const ls = leadsOf(l.source);
                  return (
                    <tr key={l.id}>
                      <Td><span className="block font-medium text-slate-900">{l.label}</span><span className="block max-w-[9rem] truncate sm:max-w-xs font-mono text-[11px] text-slate-400">{linkPath(l.source)}</span></Td>
                      <Td className="text-right">{number(clicksBySource.get(l.source) ?? 0)}</Td>
                      <Td className="text-right">{number(ls.length)}</Td>
                      <Td className="text-right">{number(ls.filter((x) => x.paymentStatus === "PAID").length)}</Td>
                      <Td>
                        <div className="flex items-center justify-end gap-1.5">
                          <CopyLink path={linkPath(l.source)} />
                          <ActionButton action={deletePromoLink} fields={{ id: l.id }} label="Hapus" variant="danger" confirm={`Hapus link "${l.label}"? Link tidak berfungsi lagi sebagai pelacak, riwayat klik tetap tersimpan.`} />
                        </div>
                      </Td>
                    </tr>
                  );
                })}
                {otherSources.map((v) => (
                  <tr key={v.utmSource ?? "-"} className="text-slate-500">
                    <Td className="text-xs">{v.utmSource ? `Sumber: ${v.utmSource}` : "Tanpa sumber (link utama)"}</Td>
                    <Td className="text-right">{number(v._count)}</Td>
                    <Td className="text-right">{number(leadsOf((v.utmSource ?? "").toLowerCase()).length)}</Td>
                    <Td className="text-right">{number(leadsOf((v.utmSource ?? "").toLowerCase()).filter((x) => x.paymentStatus === "PAID").length)}</Td>
                    <Td />
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        {videos > 0 && <p className="mt-3 text-xs text-slate-500">Butuh bahan promosi? Lihat <Link href={`/member/tools/amunisi#p${product.id}`} className="font-medium text-brand-600 hover:underline">video dan poster di Amunisi Promosi</Link>.</p>}
      </Card>
      )}

      {/* Data pendaftar */}
      {(view === "pendaftar" || view === "belum" || view === "waiting") && (bdk ? (
        <Card className="p-4">
          <h2 className="text-[15px] font-semibold text-slate-900">{view === "belum" ? "Pendaftar belum bayar" : view === "waiting" ? "Pendaftar waiting list BP" : "Data pendaftar BDK"}</h2>
          <p className="mt-0.5 text-xs text-slate-500">Status terbaru langsung dari sistem BDK untuk pendaftar yang Anda bawa.</p>
          <form method="get" className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input type="hidden" name="view" value={view} />
            <div className="flex h-12 shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 focus-within:border-primary sm:h-10 sm:flex-1"><Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input name="q" defaultValue={qParam ?? ""} placeholder="Cari nama, email, atau WhatsApp..." className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400 sm:text-sm" />
            </div>
            <select name="kat" defaultValue={kat} className="h-12 rounded-full border border-slate-200 bg-white px-4 text-base text-ink-700 sm:h-10 sm:text-sm">
              <option value="">Semua kategori</option>
              {["A", "B", "C", "D"].map((k) => <option key={k} value={k}>Kategori {k}</option>)}
              <option value="none">Belum memilih</option>
            </select>
            <button type="submit" className="h-12 shrink-0 rounded-full logo-grad-bar px-5 text-sm font-semibold text-white sm:h-10">Cari</button>
          </form>
          <p className="mt-2 text-[11px] text-slate-400">{bdkShown.length} pendaftar</p>

          <Table className="mt-2">
            <THead><tr>
              <Th>Nama</Th><Th>WhatsApp</Th><Th>Email</Th><Th>Wilayah</Th><Th>Domisili</Th><Th>Kota/Kabupaten</Th><Th>Pekerjaan</Th><Th>Akses</Th><Th>Status Join Program</Th>
              <Th>Ide Bisnis</Th><Th>Personal Income</Th><Th>Tujuan Program</Th><Th>Sumber Info</Th><Th>Sumber Link</Th><Th>Tanggal Daftar</Th><Th>Posisi Konsultasi</Th>
              <Th>Jadwal Konsultasi</Th><Th>Konsultasi Lanjutan</Th><Th>Waiting list BP</Th><Th>Video</Th>
            </tr></THead>
            <tbody>
              {bdkShown.length === 0 && <EmptyRow colSpan={20} text="Tidak ada data." />}
              {bdkShown.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap font-medium text-slate-900">{r.nama}</Td>
                  <Td className="whitespace-nowrap text-xs"><WaLink wa={r.whatsapp} /></Td>
                  <Td className="whitespace-nowrap text-xs">{maskEmail(r.email)}</Td>
                  <Td className="whitespace-nowrap text-xs">{WILAYAH[r.wilayah] ?? "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.provinsi}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.kabupaten}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.pekerjaan || "-"}</Td>
                  <Td><StatusBadge status={r.bayar === "AKTIF" ? "PAID" : r.bayar === "VERIFIKASI" ? "PENDING" : r.bayar === "DITOLAK" ? "FAILED" : "UNPAID"} label={r.bayar === "AKTIF" ? "Aktif" : BDK_BAYAR_LABEL[r.bayar]} /></Td>
                  <Td className="whitespace-nowrap text-xs">{JOIN[r.eventStatus] ?? "Belum ikut"}</Td>
                  <Td className="min-w-[160px] text-xs">{r.ide || "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.pendapatan || "-"}</Td>
                  <Td className="min-w-[220px] max-w-[300px] text-xs">{r.tujuan || "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.sumber || "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.source || "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{fmtDateTime(r.createdAt)}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.posisi || "Belum"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.jadwal ?? "Belum"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.konsultasi ? fmtDate(r.konsultasi) : "Belum"}</Td>
                  <Td className="whitespace-nowrap text-xs capitalize">{r.waiting ?? "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.videoSelesai ? "Selesai" : `${r.videoPersen}%`}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="mt-2 text-[11px] text-slate-400">Pendaftar dikenali dari link member Anda (kode referral di form BDK), atau dari kecocokan WhatsApp/email dengan lead Anda.</p>
        </Card>
      ) : (
      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Data pendaftar</h2>
        <Table className="mt-3">
          <THead><tr><Th>Nama</Th><Th>WhatsApp</Th><Th>Kota</Th><Th>Sumber</Th><Th>Follow up</Th><Th>Pembayaran</Th><Th>Tanggal</Th></tr></THead>
          <tbody>
            {shown.length === 0 && <EmptyRow colSpan={7} text="Tidak ada data." />}
            {shown.map((l) => (
              <tr key={l.id}>
                <Td className="font-medium text-slate-900">{l.name}</Td>
                <Td className="whitespace-nowrap text-xs"><WaLink wa={l.whatsapp} /></Td>
                <Td className="text-xs">{l.city ?? "-"}</Td>
                <Td className="text-xs">{l.referralVisit?.utmSource ?? "-"}</Td>
                <Td className="text-xs">{FOLLOW_UP_LABEL[l.followUpStatus]}</Td>
                <Td><StatusBadge status={l.paymentStatus === "PAID" ? "PAID" : l.paymentStatus} label={LEAD_PAY_LABEL[l.paymentStatus]} /></Td>
                <Td className="whitespace-nowrap text-xs">{fmtDate(l.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="mt-2 text-[11px] text-slate-400">Waiting list = pendaftar yang pembayarannya sedang menunggu verifikasi.</p>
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
        <h2 className="text-[15px] font-semibold text-slate-900">Jadwal Business Presentation</h2>
        <Table className="mt-3">
          <THead><tr><Th>Acara</Th><Th>Jadwal</Th><Th>Tempat</Th><Th>Petugas</Th><Th className="text-right">Terisi</Th></tr></THead>
          <tbody>
            {schedules.length === 0 && <EmptyRow colSpan={5} text="Belum ada jadwal mendatang." />}
            {schedules.map((s) => (
              <tr key={s.id}>
                <Td className="font-medium text-slate-900">{s.title}</Td>
                <Td className="whitespace-nowrap text-xs">{fmtDateTime(s.startAt)}</Td>
                <Td className="text-xs">{s.isOnline ? "Online" : s.location ?? "-"}</Td>
                <Td className="text-xs">{s.officer}</Td>
                <Td className="text-right text-xs">{s._count.bookings} / {s.capacity}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        {myBookings.length > 0 && (
          <>
            <h3 className="mt-5 text-sm font-semibold text-slate-900">Peserta BP dari Anda</h3>
            <Table className="mt-2">
              <THead><tr><Th>Nama</Th><Th>Jadwal</Th><Th>Status</Th><Th>Hasil</Th></tr></THead>
              <tbody>
                {myBookings.map((b) => (
                  <tr key={b.id}>
                    <Td className="font-medium text-slate-900">{b.name}</Td>
                    <Td className="text-xs">{b.schedule.title} · {fmtDateTime(b.schedule.startAt)}</Td>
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
