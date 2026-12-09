import Link from "next/link";
import { WelcomePopup } from "@/components/dashboard/WelcomePopup";
import {
  ArrowUpRight, CalendarDays, ChevronRight, CircleCheck, Clock, Coins, Contact, CreditCard, Plus, Receipt, Search,
  ShoppingBag, SlidersHorizontal, Ticket, UserCheck, UserPlus, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { requirePage, can } from "@/lib/auth";
import { resolvePeriod } from "@/lib/period";
import { getDashboard, getDashboardExtras } from "@/lib/services/dashboard";
import { compact, number, rupiah, fmtDateTime } from "@/lib/format";
import { ORDER_STATUS_LABEL } from "@/lib/services/order";
import { Avatar, Card, IconButton, PillLink, StatusBadge } from "@/components/ui";
import { PeriodFilter } from "@/components/PeriodFilter";
import { IncomeSpendChart, StripedDonut } from "@/components/dashboard/charts";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

function CardTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-[17px] font-medium tracking-tight text-ink">{title}</h3>
      {children && <div className="flex items-center gap-1.5">{children}</div>}
    </div>
  );
}

const TASK_TONES = {
  orange: { card: "bg-orange-50/80 border-orange-100", icon: "bg-orange-500" },
  blue: { card: "bg-primary-50 border-primary-100", icon: "bg-primary" },
  pink: { card: "bg-pink-50/80 border-pink-100", icon: "bg-pink-500" },
  green: { card: "bg-emerald-50/80 border-emerald-100", icon: "bg-emerald-500" },
} as const;

type Task = { tone: keyof typeof TASK_TONES; icon: LucideIcon; title: string; desc: string; href: string; done: boolean };

function TaskCard({ tone, icon: Icon, title, desc, href, done }: Task) {
  const t = TASK_TONES[tone];
  return (
    <Link href={href} className={cn("block rounded-md border p-4 transition hover:-translate-y-0.5 hover:shadow-card", t.card)}>
      <div className="flex items-start justify-between">
        <span className={cn("grid h-8 w-8 place-items-center rounded-md text-white", t.icon)}><Icon className="h-4 w-4" /></span>
        <CircleCheck className={cn("h-5 w-5", done ? "text-emerald-500" : "text-slate-300")} strokeWidth={1.6} />
      </div>
      <p className="mt-3 text-[13px] font-bold leading-snug text-ink">{title}</p>
      <p className="mt-1 text-[11.5px] leading-relaxed text-ink-500">{desc}</p>
    </Link>
  );
}

const ORDER_ROWS: { status: string; color: string }[] = [
  { status: "PENDING_PAYMENT", color: "bg-violet-600" },
  { status: "PENDING_VERIFICATION", color: "bg-sky-500" },
  { status: "PAID", color: "bg-emerald-600" },
  { status: "CANCELLED", color: "bg-rose-500" },
  { status: "REFUNDED", color: "bg-amber-400" },
];

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const admin = await requirePage("dashboard");
  const period = resolvePeriod(await searchParams);
  const [d, x] = await Promise.all([getDashboard(period), getDashboardExtras(period)]);
  const k = d.kpi;
  // Jeda animasi masuk bertahap (ms)
  const dl = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;
  const a = x.actions;

  // Ringkasan leads (donat)
  const fu = (s: string[]) => d.followUp.filter((f) => s.includes(f.status)).reduce((n, f) => n + f.count, 0);
  const donut = [
    { label: "Konversi", value: fu(["CONVERTED"]), color: "#3A5ADB" },
    { label: "Dalam proses", value: fu(["CONTACTED", "INTERESTED", "FOLLOW_UP"]), color: "#FB923C" },
    { label: "Baru", value: fu(["NEW"]), color: "#C9D2E0" },
    { label: "Tidak tertarik", value: fu(["NOT_INTERESTED"]), color: "#94A3B8" },
  ];

  // Revenue vs belanja iklan (12 bulan)
  const ie = d.months.map((m) => ({ label: m.label, key: m.key, revenue: m.revenue, spend: x.spendMonthly.find((s) => s.ym === m.key)?.spend ?? 0 }));
  const ieLast = ie[ie.length - 1];

  // Ringkasan order per status
  const os = ORDER_ROWS.map((r) => ({ ...r, ...(x.orderStatus.find((o) => o.status === r.status) ?? { count: 0, amount: 0 }) }));
  const osMax = Math.max(1, ...os.map((o) => o.count));

  const tasks: Task[] = [];
  if (can(admin, "affiliate")) tasks.push({
    tone: "orange", icon: UserPlus, href: "/admin/affiliates?status=PENDING", done: a.pendingAffiliates === 0,
    title: `${a.pendingAffiliates} affiliate menunggu persetujuan`,
    desc: a.firstPendingAffiliate ? `Mulai dari ${a.firstPendingAffiliate}. Verifikasi data & berikan affiliate code.` : "Tidak ada pendaftaran affiliate yang tertunda.",
  });
  if (can(admin, "payment")) tasks.push({
    tone: "blue", icon: CreditCard, href: "/admin/payments?status=PENDING_VERIFICATION", done: a.pendingPayments === 0,
    title: `${a.pendingPayments} pembayaran perlu diverifikasi`,
    desc: a.pendingPayments ? `Total ${rupiah(a.pendingPaymentsAmount)} menunggu dicek bukti transfernya.` : "Semua bukti transfer sudah diproses.",
  });
  if (can(admin, "lead")) tasks.push({
    tone: "pink", icon: Contact, href: "/admin/leads?followUp=NEW", done: a.newLeads === 0,
    title: `${a.newLeads} leads baru belum dihubungi`, desc: "Follow-up calon peserta yang baru mendaftar melalui landing page atau BDK.",
  });
  if (can(admin, "ticket")) tasks.push({
    tone: "green", icon: Ticket, href: "/admin/tickets?tab=claims", done: a.pendingClaims + a.pendingQuota === 0,
    title: `${a.pendingClaims} klaim tiket · ${a.pendingQuota} kuota belum dibayar`, desc: "Tinjau klaim hasil penjualan tiket dan pembelian kuota affiliate.",
  });
  const openTasks = tasks.filter((t) => !t.done).length;
  const welcomeItems = tasks.filter((t) => !t.done).slice(0, 3).map((t) => ({ title: t.title, href: t.href }));

  const kpis: [LucideIcon, string, string, string][] = [
    [Users, "Affiliate aktif", number(k.totalAffiliates), "/admin/affiliates?status=APPROVED"],
    [Clock, "Menunggu persetujuan", number(k.pendingAffiliates), "/admin/affiliates?status=PENDING"],
    [Contact, "Leads", number(k.leads), "/admin/leads"],
    [UserCheck, "Join program", number(k.joined), "/admin/sales?status=PAID"],
    [ShoppingBag, "Transaksi", number(k.transactions), "/admin/sales"],
    [Receipt, "Revenue", rupiah(k.revenue), "/admin/reports?tab=sales"],
    [Coins, "Komisi", rupiah(k.commission), "/admin/commissions"],
    [Wallet, "Saldo iklan", rupiah(k.walletAvailable), "/admin/wallets"],
    [CalendarDays, "Event aktif", number(k.activeEvents), "/admin/events"],
    [Ticket, "Tiket terjual", number(k.ticketsSold), "/admin/tickets?tab=sales"],
  ];

  return (
    <div>
      <WelcomePopup name={admin.name} role={admin.roleName} items={welcomeItems} />
      {/* Header halaman */}
      <div className="rv mb-5 flex flex-wrap items-end justify-between gap-4" style={dl(0)}>
        <div>
          <p className="text-sm text-ink-500">Kelola dan pantau bisnis KAT SM</p>
          <h1 className="text-[30px] font-semibold leading-tight tracking-tight text-ink md:text-[36px]">Dashboard Overview</h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
          <form action="/admin/search" className="relative min-w-0 flex-1 md:w-[340px] md:flex-none">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-500" />
            <input name="q" placeholder="Cari affiliate, leads, order..." className="h-12 w-full rounded-full border border-slate-300/70 bg-white/60 pl-11 pr-4 text-sm text-ink outline-none placeholder:text-ink-500 focus:bg-white focus:ring-4 focus:ring-white/70" />
          </form>
          <PeriodFilter label={period.label} />
        </div>
      </div>

      {/* Strip KPI (DASH-001..010) */}
      <div className="scrollbar-none -mx-1 mb-4 flex gap-2.5 overflow-x-auto px-1 pb-1">
        {kpis.map(([Icon, label, value, href], i) => (
          <Link key={label} href={href} style={dl(120 + i * 60)} className="rv-pop lift flex shrink-0 items-center gap-2.5 rounded-full border border-white/80 bg-white/80 py-1.5 pl-1.5 pr-4 shadow-card transition hover:bg-white">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-ink-700"><Icon className="h-4 w-4" strokeWidth={1.8} /></span>
            <span className="leading-tight">
              <span className="block text-[10.5px] text-ink-500">{label}</span>
              <span className="block text-[13px] font-bold text-ink">{value}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(240px,0.95fr)_minmax(0,2.5fr)_minmax(260px,1.05fr)]">
        {/* Kolom 1: tindakan prioritas */}
        <Card className="rv lift rounded-md p-4" style={dl(300)}>
          <CardTitle title="Tindakan Saya">
            {can(admin, "affiliate", "create") && <IconButton href="/admin/affiliates?new=1" title="Tambah affiliate"><Plus className="h-4 w-4" /></IconButton>}
          </CardTitle>
          <div className="mt-3 flex gap-1.5">
            <span className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-medium text-white">Hari ini</span>
            <Link href="/admin/notifications" className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-ink-700 hover:border-slate-300">Notifikasi</Link>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2 py-1.5">
            <span className="grid h-6 min-w-6 place-items-center rounded-full border border-slate-200 px-1 text-[11px] font-bold text-ink">{openTasks}</span>
            <span className="text-[13px] font-medium text-ink">Tugas berjalan</span>
          </div>
          <div className="mt-3 space-y-2.5">
            {tasks.map((t, i) => <div key={t.href} className="rv" style={dl(520 + i * 110)}><TaskCard {...t} /></div>)}
          </div>
        </Card>

        {/* Kolom 2: ringkasan */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-2 xl:col-span-1 xl:auto-rows-min">
          <Card className="rv lift rounded-md p-4" style={dl(380)}>
            <CardTitle title="Ringkasan Leads">
              <IconButton href="/admin/leads" title="Buka leads"><ArrowUpRight className="h-4 w-4" /></IconButton>
            </CardTitle>
            <div className="mt-3"><StripedDonut segments={donut} /></div>
            <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
              {donut.map((s) => (
                <span key={s.label} className="flex items-center gap-1.5 text-xs text-ink-700">
                  <i className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                  {s.label}: <b className="font-semibold text-ink">{s.value}</b>
                </span>
              ))}
            </div>
          </Card>

          <Card className="rv lift rounded-md p-4" style={dl(480)}>
            <CardTitle title="Revenue vs Iklan">
              <IconButton href="/admin/ads" title="Kampanye iklan"><SlidersHorizontal className="h-4 w-4" /></IconButton>
              <IconButton href="/admin/reports?tab=sales" title="Laporan penjualan"><ArrowUpRight className="h-4 w-4" /></IconButton>
            </CardTitle>
            <div className="mt-2 flex flex-wrap gap-x-3 text-[11px] text-ink-500">
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-brand-500" />Revenue: <b className="text-ink">{compact(ieLast?.revenue ?? 0)}</b></span>
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-orange-400" />Iklan: <b className="text-ink">{compact(ieLast?.spend ?? 0)}</b></span>
              <span>bulan ini</span>
            </div>
            <div className="-mx-1 mt-1"><IncomeSpendChart data={ie} /></div>
          </Card>

          <Card className="rv lift rounded-md p-5 md:col-span-2" style={dl(580)}>
            <CardTitle title="Ringkasan Order">
              <span className="mr-1 hidden text-xs text-ink-500 sm:inline">{period.label}</span>
              <IconButton href="/admin/sales" title="Semua order"><SlidersHorizontal className="h-4 w-4" /></IconButton>
            </CardTitle>
            <div className="mt-4 space-y-4">
              {os.map((o, i) => (
                <Link key={o.status} href={`/admin/sales?status=${o.status}`} className="group block">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-ink">{ORDER_STATUS_LABEL[o.status]}</span>
                    <span className="flex items-center gap-3 text-ink-700">
                      <span>{o.count}</span><span className="text-slate-300">|</span><span className="min-w-[110px] text-right font-medium">{rupiah(o.amount)}</span>
                    </span>
                  </div>
                  <div className="track-stripes mt-1.5 h-4 overflow-hidden rounded-full">
                    <div className={cn("bar-stripes rv-grow h-full rounded-full group-hover:brightness-110", o.color)} style={{ width: `${o.count ? Math.max(6, (o.count / osMax) * 100) : 0}%`, ...dl(900 + i * 120) }} />
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        </div>

        {/* Kolom 3: jadwal & verifikasi */}
        <Card className="rv lift rounded-md p-4 lg:col-span-2 xl:col-span-1" style={dl(440)}>
          <CardTitle title="Jadwal Terdekat">
            <IconButton href="/admin/presentations" title="Business presentation"><CalendarDays className="h-4 w-4" /></IconButton>
          </CardTitle>
          <div className="mt-3 space-y-2.5">
            {x.schedule.length === 0 && <p className="rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-ink-500">Belum ada jadwal mendatang.</p>}
            {x.schedule.map((s, i) => (
              <Link key={s.kind + s.id} href={s.href} style={dl(700 + i * 100)} className="rv flex items-start gap-3 rounded-md border border-slate-200/80 bg-white/70 p-3 transition hover:bg-white">
                <div className="w-[74px] shrink-0">
                  <p className="text-[11px] text-ink-500">{s.kind}</p>
                  <p className="mt-1 text-[13px] font-bold text-ink">{s.at.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })}</p>
                  <p className="text-[10.5px] text-ink-500">{s.at.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" })}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink">{s.title}</p>
                  <p className="mt-1 truncate text-[11.5px] text-ink-500">{s.where} · {s.note}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-500" />
              </Link>
            ))}
          </div>
          <Link href="/admin/presentations" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-ink hover:underline">
            Lihat semua jadwal <ChevronRight className="h-4 w-4" />
          </Link>

          <div className="mt-6">
            <CardTitle title="Perlu Verifikasi">
              <IconButton href="/admin/payments" title="Pembayaran"><SlidersHorizontal className="h-4 w-4" /></IconButton>
            </CardTitle>
            <div className="mt-3 space-y-2.5">
              {x.latestPending.length === 0 && <p className="rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-ink-500">Tidak ada pembayaran yang menunggu verifikasi.</p>}
              {x.latestPending.map((p, i) => (
                <div key={p.id} style={dl(900 + i * 100)} className="rv rounded-md border border-slate-200/80 bg-white/70 p-3">
                  <div className="flex items-start gap-2.5">
                    <Avatar name={p.order.customerName} className="h-9 w-9" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink">{p.order.customerName}</p>
                      <p className="text-[11.5px] leading-snug text-ink-500">
                        Mengunggah bukti {rupiah(p.amount)} untuk {p.order.product?.code ?? p.order.type.replace("_", " ").toLowerCase()} · {p.order.orderNo}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 pl-[46px]"><PillLink href="/admin/payments?status=PENDING_VERIFICATION">Cek <ChevronRight className="h-3 w-3" /></PillLink></div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Baris bawah: performa affiliate & transaksi terbaru (DASH-013/014) */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
        <Card className="rv lift rounded-md p-4" style={dl(700)}>
          <CardTitle title="Performa Affiliate">
            <IconButton href="/admin/reports?tab=affiliate" title="Laporan affiliate"><ArrowUpRight className="h-4 w-4" /></IconButton>
          </CardTitle>
          <ul className="mt-2 divide-y divide-slate-200/60">
            {d.topAffiliates.length === 0 && <li className="py-10 text-center text-sm text-ink-500">Belum ada penjualan pada periode ini.</li>}
            {d.topAffiliates.map((af, i) => (
              <li key={af.id} style={dl(950 + i * 90)} className="rv flex items-center gap-3 py-2.5">
                <span className="w-4 text-xs font-bold text-ink-500">{i + 1}</span>
                <Avatar name={af.name} className="h-9 w-9" />
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/affiliates/${af.id}`} className="block truncate text-[13px] font-semibold text-ink hover:underline">{af.name}</Link>
                  <p className="truncate text-[11px] text-ink-500">{af.code} · {af.city ?? "-"} · {af.leads} leads · {af.sales} join</p>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-bold text-ink">{compact(af.revenue)}</p>
                  <p className="text-[11px] text-emerald-600">+{compact(af.commission)} komisi</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="rv lift rounded-md p-4" style={dl(800)}>
          <CardTitle title="Transaksi Terbaru">
            <IconButton href="/admin/sales" title="Semua transaksi"><ArrowUpRight className="h-4 w-4" /></IconButton>
          </CardTitle>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead className="text-left text-[11px] text-ink-500">
                <tr><th className="py-2 pr-3 font-medium">Order</th><th className="px-3 py-2 font-medium">Pelanggan</th><th className="px-3 py-2 font-medium">Produk</th><th className="px-3 py-2 font-medium">Affiliate</th><th className="px-3 py-2 text-right font-medium">Total</th><th className="px-3 py-2 font-medium">Status</th><th className="py-2 pl-3 font-medium">Diperbarui</th></tr>
              </thead>
              <tbody>
                {d.recentOrders.map((o) => (
                  <tr key={o.id} className="border-t border-slate-200/60">
                    <td className="py-2.5 pr-3"><Link href={`/admin/sales/${o.id}`} className="font-semibold text-ink hover:underline">{o.orderNo}</Link></td>
                    <td className="px-3 py-2.5 text-ink-700">{o.customerName}</td>
                    <td className="px-3 py-2.5 text-ink-700">{o.product?.code ?? o.ticketType?.name ?? o.type}</td>
                    <td className="px-3 py-2.5 text-ink-700">{o.affiliate ? o.affiliate.name : "Pusat"}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-ink">{rupiah(o.totalAmount)}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={o.status} label={ORDER_STATUS_LABEL[o.status]} /></td>
                    <td className="py-2.5 pl-3 text-xs text-ink-500">{fmtDateTime(o.updatedAt)}</td>
                  </tr>
                ))}
                {d.recentOrders.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-ink-500">Belum ada transaksi.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
