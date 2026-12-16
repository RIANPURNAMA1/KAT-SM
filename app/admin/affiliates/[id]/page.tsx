import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDate, fmtDateTime, number, rupiah } from "@/lib/format";
import { referralLink } from "@/lib/services/tracking";
import { getBalances, totalOf } from "@/lib/services/wallet";
import { AFFILIATE_STATUS_LABEL, affiliateEventDetail, affiliateStats } from "@/lib/services/affiliate";
import { ORDER_STATUS_LABEL } from "@/lib/services/order";
import {
  Alert, Avatar, Card, CardBody, CardHeader, DescList, EmptyRow, PageHeader, Select, StatCard, StatusBadge, Table, Td, Th, THead,
} from "@/components/ui";
import { ActionButton, ActionForm, CopyButton, SubmitButton } from "@/components/forms";
import { AffiliatePasswordButton, EditAffiliateButton, ReviewButtons, StatusChangeButton } from "@/components/affiliate/AffiliateForms";
import { assignProduct, deleteAffiliate, unassignProduct } from "../actions";
import { EventPesertaButton } from "@/components/admin/EventPesertaButton";
import { MousePointerClick, Contact, ShoppingBag, Percent, Wallet } from "lucide-react";

export const metadata = { title: "Detail Member" };

type MonthRow = { ym: string; n: bigint | number; amt?: bigint | number | null };

export default async function AffiliateDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("affiliate");
  const id = Number((await params).id);
  if (!Number.isFinite(id)) notFound();
  const a = await prisma.affiliate.findUnique({
    where: { id },
    include: { products: { include: { product: true }, orderBy: { assignedAt: "asc" } } },
  });
  if (!a) notFound();

  const since = new Date(Date.now() - 180 * 86400_000);
  const [orders, commissions, allProducts, balances, reviewer, mClicks, mLeads, mPaid, mComm] = await Promise.all([
    prisma.order.findMany({ where: { affiliateId: id }, orderBy: { createdAt: "desc" }, take: 15, include: { product: { select: { code: true } }, ticketType: { select: { name: true } } } }),
    prisma.commission.findMany({ where: { affiliateId: id }, orderBy: { createdAt: "desc" }, take: 15, include: { order: { select: { orderNo: true } }, product: { select: { code: true } } } }),
    prisma.product.findMany({ orderBy: { code: "asc" } }),
    getBalances(id),
    a.reviewedById ? prisma.adminUser.findUnique({ where: { id: a.reviewedById }, select: { name: true } }) : null,
    prisma.$queryRaw<MonthRow[]>`SELECT DATE_FORMAT(createdAt + INTERVAL 7 HOUR, '%Y-%m') ym, COUNT(*) n FROM referral_visits WHERE affiliateId = ${id} AND isCounted = 1 AND createdAt >= ${since} GROUP BY ym`,
    prisma.$queryRaw<MonthRow[]>`SELECT DATE_FORMAT(createdAt + INTERVAL 7 HOUR, '%Y-%m') ym, COUNT(*) n FROM leads WHERE affiliateId = ${id} AND createdAt >= ${since} GROUP BY ym`,
    prisma.$queryRaw<MonthRow[]>`SELECT DATE_FORMAT(paidAt + INTERVAL 7 HOUR, '%Y-%m') ym, COUNT(*) n, SUM(totalAmount) amt FROM orders WHERE affiliateId = ${id} AND status = 'PAID' AND paidAt >= ${since} GROUP BY ym`,
    prisma.$queryRaw<MonthRow[]>`SELECT DATE_FORMAT(createdAt + INTERVAL 7 HOUR, '%Y-%m') ym, COUNT(*) n, SUM(amount) amt FROM commissions WHERE affiliateId = ${id} AND status = 'CREDITED' AND createdAt >= ${since} GROUP BY ym`,
  ]);
  // Data event (klik link event, peserta, tiket lunas, margin) + rincian Program vs Event untuk kartu statistik.
  const [statMap, ev] = await Promise.all([affiliateStats([id]), affiliateEventDetail(id)]);
  const st = statMap.get(id)!;
  const rinci = (k: "clicks" | "leads" | "paid") => `Program ${number(st.program[k])} · Event ${number(st.event[k])}`;
  const bal = totalOf(balances);
  const productName = new Map(allProducts.map((p) => [p.id, p.code]));
  const assignedIds = new Set(a.products.map((p) => p.productId));
  const unassigned = allProducts.filter((p) => !assignedIds.has(p.id) && p.status === "ACTIVE");

  // 6 bulan terakhir (WIB)
  const months: string[] = [];
  const nowW = new Date(Date.now() + 7 * 3600_000);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(nowW.getUTCFullYear(), nowW.getUTCMonth() - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const pick = (rows: MonthRow[], ym: string, f: "n" | "amt" = "n") => Number(rows.find((r) => r.ym === ym)?.[f] ?? 0);
  const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("id-ID", { month: "short", year: "numeric", timeZone: "UTC" });

  const canUpdate = can(admin, "affiliate", "update");
  const isReview = a.status === "PENDING" || a.status === "REJECTED";

  return (
    <>
      <PageHeader
        back={{ href: "/admin/affiliates", label: "Daftar member" }}
        title={a.name}
        subtitle={<span className="flex flex-wrap items-center gap-2">{a.code && <span className="font-mono">{a.code}</span>}<StatusBadge status={a.status} label={AFFILIATE_STATUS_LABEL[a.status]} /></span>}
        actions={
          <>
            {isReview && <ReviewButtons id={a.id} canApprove={can(admin, "affiliate", "approve")} canReject={can(admin, "affiliate", "reject")} allowReject={a.status === "PENDING"} />}
            {!isReview && canUpdate && <StatusChangeButton id={a.id} current={a.status} />}
            {canUpdate && <AffiliatePasswordButton id={a.id} email={a.email} />}
            {canUpdate && (
              <EditAffiliateButton
                a={{ id: a.id, name: a.name, whatsapp: a.whatsapp, email: a.email, gender: a.gender, birthDate: a.birthDate ? a.birthDate.toISOString().slice(0, 10) : null, address: a.address, addressKorea: a.addressKorea, emergencyRelation: a.emergencyRelation, emergencyPhone: a.emergencyPhone, enagicId: a.enagicId, sponsor: a.sponsor, notes: a.notes }}
              />
            )}
            {can(admin, "affiliate", "delete") && (
              <ActionButton
                action={deleteAffiliate} fields={{ id: a.id }} label="Hapus member" variant="danger"
                title="Hapus member permanen?" confirmLabel="Ya, hapus"
                confirm={`Hapus ${a.name}${a.code ? ` (${a.code})` : ""} secara permanen? Akun login, akses program, link promosi, dan riwayat klik ikut terhapus. Leads dan order yang belum lunas tetap tersimpan tanpa pemilik. Tindakan ini tidak bisa dibatalkan.`}
              />
            )}
          </>
        }
      />

      {a.status === "PENDING" && <div className="mb-4"><Alert tone="amber">Pendaftaran ini menunggu verifikasi. Periksa data lalu setujui atau tolak.</Alert></div>}
      {a.statusReason && a.status !== "PENDING" && (
        <div className="mb-4"><Alert tone={a.status === "APPROVED" ? "blue" : "red"}>Catatan status: {a.statusReason}</Alert></div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard label="Total Klik (valid)" value={number(st.clicks)} hint={rinci("clicks")} icon={<MousePointerClick className="h-5 w-5" />} />
        <StatCard label="Leads & Pendaftar Event" value={number(st.leads)} hint={rinci("leads")} icon={<Contact className="h-5 w-5" />} tone="cyan" />
        <StatCard label="Total Transaksi" value={number(st.paid)} hint={rinci("paid")} icon={<ShoppingBag className="h-5 w-5" />} tone="green" />
        <StatCard label="Komisi + Margin Tiket" value={rupiah(st.commission)} hint={`Komisi ${rupiah(st.program.commission)} · Tiket ${rupiah(st.event.commission)}`} icon={<Percent className="h-5 w-5" />} tone="violet" />
        <StatCard label="Saldo Iklan" value={rupiah(bal.available)} hint={`Dialokasikan ${rupiah(bal.allocated)}`} icon={<Wallet className="h-5 w-5" />} tone="amber" href={`/admin/wallets/${a.id}`} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Profil Member" />
          <CardBody>
            <div className="mb-4 flex items-center gap-3">
              <Avatar name={a.name} src={a.photoUrl} className="h-12 w-12 text-base" />
              <div>
                <p className="font-semibold text-slate-900">{a.name}</p>
                <p className="text-xs text-slate-500">ID #{a.id}</p>
              </div>
            </div>
            <DescList
              items={[
                ["Member Code", a.code ?? "Belum dibuat"],
                ["Status", AFFILIATE_STATUS_LABEL[a.status]],
                ["WhatsApp", <a key="wa" className="text-brand-600 hover:underline" href={`https://wa.me/${a.whatsapp}`} target="_blank">{a.whatsapp}</a>],
                ["Email", a.email],
                ["Jenis kelamin", a.gender === "L" ? "Laki-laki" : a.gender === "P" ? "Perempuan" : "-"],
                ["Tanggal lahir", a.birthDate ? fmtDate(a.birthDate) : "-"],
                ["Alamat di Indonesia", a.address],
                ["Alamat di Korea", a.addressKorea || "-"],
                ["Kontak emergency", a.emergencyPhone ? `${a.emergencyRelation ?? ""} · ${a.emergencyPhone}`.replace(/^ · /, "") : "-"],
                ["No. ID Enagic", a.enagicId || "-"],
                ["Sponsor langsung", a.sponsor || "-"],
                ["Negara domisili", a.country || "Indonesia"],
                ["Kota / Provinsi", [a.city, a.province].filter(Boolean).join(", ") || "-"],
                ["Tanggal daftar", fmtDateTime(a.createdAt)],
                ["Tanggal bergabung", fmtDate(a.joinedAt)],
                ["Diverifikasi oleh", reviewer ? `${reviewer.name} · ${fmtDateTime(a.reviewedAt)}` : "-"],
                ["Setuju S&K", a.agreedTerms ? "Ya" : "Tidak"],
                ["Informasi tambahan", a.extraInfo],
                ["Catatan admin", a.notes],
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Saldo Iklan per Produk" subtitle="Dari wallet ledger" />
          <CardBody className="space-y-3">
            {balances.size === 0 && <p className="text-sm text-slate-400">Belum ada mutasi saldo.</p>}
            {[...balances.values()].map((b) => (
              <div key={b.productId} className="rounded-md border border-slate-100 p-3">
                <p className="text-xs font-semibold text-slate-500">{productName.get(b.productId) ?? `#${b.productId}`}</p>
                <p className="text-lg font-bold text-slate-900">{rupiah(b.available)}</p>
                <div className="mt-1 grid grid-cols-3 gap-1 text-[11px] text-slate-500">
                  <span>Kredit {rupiah(b.credited)}</span><span>Alokasi {rupiah(b.allocated)}</span><span>Terpakai {rupiah(b.spent)}</span>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="Produk & Referral Link" subtitle="Link unik per kombinasi member dan produk" />
        <CardBody className="space-y-3">
          {a.products.length === 0 && <p className="text-sm text-slate-400">Belum ada produk yang ditetapkan.</p>}
          {a.products.map((ap) => {
            const link = a.code ? referralLink(a.code, ap.product.code) : null;
            return (
              <div key={ap.id} className="flex flex-wrap items-center gap-3 rounded-md border border-slate-100 p-3">
                <div className="min-w-[140px]">
                  <p className="text-sm font-semibold text-slate-900">{ap.product.name}</p>
                  <p className="text-xs text-slate-400">Sejak {fmtDate(ap.assignedAt)} · {ap.product.status === "ACTIVE" ? "Aktif" : "Nonaktif"}</p>
                </div>
                <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{link ?? "Link tersedia setelah member disetujui"}</code>
                {link && <CopyButton text={link} label="Salin link" />}
                {canUpdate && (
                  <ActionButton action={unassignProduct} fields={{ id: a.id, productId: ap.productId }} label="Lepas" variant="ghost" confirm={`Lepas produk ${ap.product.code} dari member ini?`} />
                )}
              </div>
            );
          })}
          {canUpdate && unassigned.length > 0 && (
            <ActionForm action={assignProduct} className="flex flex-wrap items-center gap-2 pt-1">
              <input type="hidden" name="id" value={a.id} />
              <Select name="productId" className="max-w-xs">
                {unassigned.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
              </Select>
              <SubmitButton variant="secondary">Tetapkan produk</SubmitButton>
            </ActionForm>
          )}
        </CardBody>
      </Card>

      {/* Event yang dipromosikan member: dari link event, peserta, dan penjualan tiket */}
      <Card className="mt-5">
        <CardHeader title="Event yang Dipromosikan" subtitle="Peserta yang mendaftar atau membeli tiket lewat link member ini" />
        <Table className="mt-3">
          <THead>
            <tr><Th>Event</Th><Th>Tanggal</Th><Th className="text-right">Klik link</Th><Th className="text-right">Peserta</Th><Th className="text-right">Hadir</Th><Th className="text-right">Tiket lunas</Th><Th className="text-right">Margin tiket</Th><Th className="text-right">Aksi</Th></tr>
          </THead>
          <tbody>
            {ev.events.length === 0 && <EmptyRow colSpan={8} text="Member ini belum mempromosikan event." />}
            {ev.events.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50/60">
                <Td>
                  <Link href={`/admin/events/${e.id}/peserta`} className="font-semibold text-slate-900 hover:text-brand-600">{e.name}</Link>
                  <span className="block text-[11px] text-slate-400">{e.isPaid ? "Berbayar" : "Gratis"}</span>
                </Td>
                <Td className="whitespace-nowrap text-xs">{fmtDate(e.startAt)}</Td>
                <Td className="text-right">{number(e.clicks)}</Td>
                <Td className="text-right font-semibold">{number(e.peserta)}</Td>
                <Td className="text-right">{number(e.hadir)}</Td>
                <Td className="text-right">{e.isPaid || e.lunas ? number(e.lunas) : "-"}</Td>
                <Td className="text-right">{e.isPaid || e.margin ? rupiah(e.margin) : "-"}</Td>
                <Td className="text-right"><EventPesertaButton eventId={e.id} eventName={e.name} memberName={a.name} peserta={ev.lengkap[e.id] ?? []} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Peserta Event dari Member" subtitle="15 pendaftar event terakhir" />
        <Table className="mt-3">
          <THead>
            <tr><Th>Nama</Th><Th>WhatsApp</Th><Th>Event</Th><Th>Kode tiket</Th><Th>Terdaftar</Th><Th>Status</Th></tr>
          </THead>
          <tbody>
            {ev.peserta.length === 0 && <EmptyRow colSpan={6} text="Belum ada peserta event dari member ini." />}
            {ev.peserta.map((p) => (
              <tr key={p.id}>
                <Td className="font-medium text-slate-900">{p.name}</Td>
                <Td className="text-xs">{p.whatsapp}</Td>
                <Td className="text-xs"><Link href={`/admin/events/${p.eventId}/peserta`} className="hover:text-brand-600">{p.event.name}</Link></Td>
                <Td className="font-mono text-[11px] text-slate-500">{p.ticketCode ?? "-"}</Td>
                <Td className="whitespace-nowrap text-xs">{fmtDateTime(p.createdAt)}</Td>
                <Td><StatusBadge status={p.status === "ATTENDED" ? "ACTIVE" : p.status === "CANCELLED" ? "REJECTED" : "PENDING"} label={p.status === "ATTENDED" ? "Hadir" : p.status === "CANCELLED" ? "Batal" : "Terdaftar"} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Riwayat Performa" subtitle="6 bulan terakhir" />
        <Table className="mt-3">
          <THead>
            <tr><Th>Bulan</Th><Th className="text-right">Klik valid</Th><Th className="text-right">Leads</Th><Th className="text-right">Transaksi</Th><Th className="text-right">Revenue</Th><Th className="text-right">Komisi</Th><Th className="text-right">Konversi</Th></tr>
          </THead>
          <tbody>
            {months.map((m) => {
              const l = pick(mLeads, m);
              const p = pick(mPaid, m);
              return (
                <tr key={m}>
                  <Td>{monthLabel(m)}</Td>
                  <Td className="text-right">{number(pick(mClicks, m))}</Td>
                  <Td className="text-right">{number(l)}</Td>
                  <Td className="text-right">{number(p)}</Td>
                  <Td className="text-right">{rupiah(pick(mPaid, m, "amt"))}</Td>
                  <Td className="text-right">{rupiah(pick(mComm, m, "amt"))}</Td>
                  <Td className="text-right">{l ? `${((p / l) * 100).toFixed(1)}%` : "N/A"}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Riwayat Penjualan" subtitle="15 order terakhir" />
          <Table className="mt-3">
            <THead><tr><Th>Order</Th><Th>Pelanggan</Th><Th>Produk</Th><Th className="text-right">Total</Th><Th>Status</Th></tr></THead>
            <tbody>
              {orders.length === 0 && <EmptyRow colSpan={5} />}
              {orders.map((o) => (
                <tr key={o.id}>
                  <Td><Link href={`/admin/sales/${o.id}`} className="font-mono text-xs text-brand-600 hover:underline">{o.orderNo}</Link><span className="block text-[11px] text-slate-400">{fmtDate(o.createdAt)}</span></Td>
                  <Td className="text-xs">{o.customerName}</Td>
                  <Td className="text-xs">{o.product?.code ?? o.ticketType?.name ?? o.type}</Td>
                  <Td className="text-right">{rupiah(o.totalAmount)}</Td>
                  <Td><StatusBadge status={o.status} label={ORDER_STATUS_LABEL[o.status]} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <Card>
          <CardHeader title="Riwayat Komisi" subtitle="15 komisi terakhir" />
          <Table className="mt-3">
            <THead><tr><Th>Tanggal</Th><Th>Order</Th><Th>Produk</Th><Th className="text-right">Dasar × %</Th><Th className="text-right">Komisi</Th><Th>Status</Th></tr></THead>
            <tbody>
              {commissions.length === 0 && <EmptyRow colSpan={6} />}
              {commissions.map((c) => (
                <tr key={c.id}>
                  <Td className="whitespace-nowrap text-xs">{fmtDate(c.createdAt)}</Td>
                  <Td className="font-mono text-xs">{c.order.orderNo}</Td>
                  <Td className="text-xs">{c.product.code}</Td>
                  <Td className="text-right text-xs">{rupiah(c.baseAmount)} × {Number(c.percent)}%</Td>
                  <Td className="text-right font-semibold">{rupiah(c.amount)}</Td>
                  <Td><StatusBadge status={c.status} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>
    </>
  );
}
