import Link from "next/link";
import { Ticket, Wallet, Users, Boxes } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage, type CurrentAdmin } from "@/lib/auth";
import { fmtDateTime, number, rupiah } from "@/lib/format";
import { CLAIM_STATUS_LABEL, QUOTA_STATUS_LABEL, centralAvailable, ticketReport } from "@/lib/services/ticket";
import { Alert, Card, CardHeader, EmptyRow, Field, Input, PageHeader, Select, StatCard, StatusBadge, Table, Td, Th, THead, Badge } from "@/components/ui";
import { Pagination, Tabs, pageOf, sp1, type SP } from "@/components/list";
import { ActionButton, ActionForm, CopyButton, SubmitButton } from "@/components/forms";
import { approveClaim, rejectClaim, requestQuota, runExpireQuotas, saveTicketType, submitClaim, toggleTicketType } from "./actions";
import { TicketTypeModal } from "./TicketTypeModal";
import { stokLabel } from "@/lib/ticket-stock";

export const metadata = { title: "Tiket" };

const TABS = [
  ["types", "Jenis Tiket"],
  ["quotas", "Kuota Member"],
  ["sales", "Penjualan"],
  ["claims", "Klaim"],
  ["expiry", "Kedaluwarsa"],
  ["report", "Laporan"],
] as const;

export default async function TicketsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("ticket");
  const sp = await searchParams;
  const tab = (TABS.find(([k]) => k === sp1(sp, "tab"))?.[0] ?? "types") as (typeof TABS)[number][0];
  const eventId = parseInt(sp1(sp, "event") || "0", 10) || undefined;
  const events = await prisma.event.findMany({ where: { status: { in: ["DRAFT", "PUBLISHED"] } }, orderBy: { startAt: "desc" }, select: { id: true, name: true } });

  const [soldAgg, activeQuota, pendingClaims, quotaRemaining] = await Promise.all([
    prisma.ticketSale.aggregate({ where: { order: { status: "PAID" } }, _sum: { quantity: true, margin: true } }),
    prisma.ticketQuota.count({ where: { status: "ACTIVE" } }),
    prisma.ticketClaim.count({ where: { status: "PENDING" } }),
    prisma.ticketQuota.aggregate({ where: { status: "ACTIVE" }, _sum: { remaining: true } }),
  ]);

  const qsBase = (k: string) => `/admin/tickets?tab=${k}${eventId ? `&event=${eventId}` : ""}`;

  return (
    <>
      <PageHeader title="Ticket Management" subtitle="Jenis tiket, kuota harga khusus member, penjualan, klaim, dan laporan." />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tiket terjual (lunas)" value={number(soldAgg._sum.quantity ?? 0)} icon={<Ticket className="h-5 w-5" />} />
        <StatCard label="Margin member" value={rupiah(soldAgg._sum.margin ?? 0)} tone="green" icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Kuota aktif" value={number(activeQuota)} hint={`Sisa ${number(quotaRemaining._sum.remaining ?? 0)} tiket`} tone="cyan" icon={<Boxes className="h-5 w-5" />} />
        <StatCard label="Klaim menunggu" value={number(pendingClaims)} tone="amber" icon={<Users className="h-5 w-5" />} href="/admin/tickets?tab=claims" />
      </div>
      <Card>
        <Tabs active={tab} items={TABS.map(([k, l]) => ({ key: k, label: l, href: qsBase(k), count: k === "claims" ? pendingClaims : undefined }))} />
        <form method="get" className="flex flex-wrap items-center gap-2 px-5 pt-4">
          <input type="hidden" name="tab" value={tab} />
          <select name="event" defaultValue={eventId ?? ""} className="h-10 rounded-md border border-slate-200 bg-white px-3 pr-8 text-sm">
            <option value="">Semua event</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <button className="h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Terapkan</button>
        </form>
        {tab === "types" && <TypesTab admin={admin} eventId={eventId} events={events} />}
        {tab === "quotas" && <QuotasTab admin={admin} eventId={eventId} sp={sp} />}
        {tab === "sales" && <SalesTab eventId={eventId} sp={sp} />}
        {tab === "claims" && <ClaimsTab admin={admin} />}
        {tab === "expiry" && <ExpiryTab admin={admin} />}
        {tab === "report" && <ReportTab eventId={eventId} />}
      </Card>
    </>
  );
}

async function TypesTab({ admin, eventId, events }: { admin: CurrentAdmin; eventId?: number; events: { id: number; name: string }[] }) {
  const types = await prisma.ticketType.findMany({ where: eventId ? { eventId } : {}, include: { event: true }, orderBy: [{ eventId: "desc" }, { id: "asc" }] });
  return (
    <>
      {can(admin, "ticket", "create") && (
        <ActionForm action={saveTicketType} resetOnSuccess className="grid gap-3 border-b border-slate-100 p-5 md:grid-cols-6 md:items-end">
          <Field label="Event" className="md:col-span-2">
            <Select name="eventId" defaultValue={eventId ?? ""} required>
              <option value="">Pilih event</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </Select>
          </Field>
          <Field label="Nama tiket"><Input name="name" placeholder="Reguler" required /></Field>
          <Field label="Harga normal"><Input name="normalPrice" type="number" min={0} placeholder="100000" required /></Field>
          <Field label="Harga member"><Input name="affiliatePrice" type="number" min={0} placeholder="70000" required /></Field>
          <Field label="Stok"><Input name="stock" type="number" min={0} placeholder="300" required /></Field>
          <div className="md:col-span-6 flex justify-end"><SubmitButton>Tambah jenis tiket</SubmitButton></div>
        </ActionForm>
      )}
      <Table>
        <THead><tr><Th>Jenis tiket</Th><Th>Harga normal</Th><Th>Harga member</Th><Th>Stok</Th><Th>Dialokasikan</Th><Th>Terjual pusat</Th><Th>Sisa pusat</Th><Th>Status</Th><Th className="text-right">Aksi</Th></tr></THead>
        <tbody>
          {types.length === 0 && <EmptyRow colSpan={9} text="Belum ada jenis tiket." />}
          {types.map((t) => (
            <tr key={t.id}>
              <Td><p className="font-semibold text-slate-800">{t.name}</p><Link href={`/admin/events/${t.eventId}`} className="text-xs text-slate-400 hover:text-brand-600">{t.event.name}</Link></Td>
              <Td>{rupiah(t.normalPrice)}</Td>
              <Td>{rupiah(t.affiliatePrice)}</Td>
              <Td>{stokLabel(t.stock)}</Td>
              <Td>{number(t.allocated)}</Td>
              <Td>{number(t.soldCentral)}</Td>
              <Td className="font-semibold">{stokLabel(centralAvailable(t))}</Td>
              <Td><StatusBadge status={t.isActive ? "ACTIVE" : "INACTIVE"} label={t.isActive ? "Aktif" : "Nonaktif"} /></Td>
              <Td className="text-right">
                {can(admin, "ticket", "update") && (
                  <div className="flex justify-end gap-1.5">
                    <TicketTypeModal t={t} />
                    <ActionButton action={toggleTicketType} fields={{ id: t.id }} label={t.isActive ? "Nonaktifkan" : "Aktifkan"} variant="ghost" />
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}

async function QuotasTab({ admin, eventId, sp }: { admin: CurrentAdmin; eventId?: number; sp: SP }) {
  const { skip, take } = pageOf(sp);
  const where = eventId ? { ticketType: { eventId } } : {};
  const [quotas, total, affiliates, types] = await Promise.all([
    prisma.ticketQuota.findMany({ where, skip, take, orderBy: { createdAt: "desc" }, include: { affiliate: true, ticketType: { include: { event: true } }, order: true } }),
    prisma.ticketQuota.count({ where }),
    prisma.affiliate.findMany({ where: { status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true } }),
    prisma.ticketType.findMany({ where: { isActive: true, event: { status: { in: ["DRAFT", "PUBLISHED"] } }, ...(eventId ? { eventId } : {}) }, include: { event: true } }),
  ]);
  return (
    <>
      {can(admin, "ticket", "create") && (
        <ActionForm action={requestQuota} resetOnSuccess className="grid gap-3 border-b border-slate-100 p-5 md:grid-cols-4 md:items-end">
          <Field label="Member">
            <Select name="affiliateId" required defaultValue="">
              <option value="">Pilih member</option>
              {affiliates.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
            </Select>
          </Field>
          <Field label="Jenis tiket">
            <Select name="ticketTypeId" required defaultValue="">
              <option value="">Pilih tiket</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.event.name} — {t.name} ({rupiah(t.affiliatePrice)})</option>)}
            </Select>
          </Field>
          <Field label="Jumlah tiket"><Input name="quantity" type="number" min={1} defaultValue={5} required /></Field>
          <SubmitButton>Catat pembelian kuota</SubmitButton>
        </ActionForm>
      )}
      <div className="px-5 pt-4">
        <Alert>Kuota baru berstatus <b>Menunggu Bayar</b>. Setelah pembayaran diverifikasi di menu Pembayaran, kuota otomatis aktif dan stok pusat dialokasikan.</Alert>
      </div>
      <Table className="mt-3">
        <THead><tr><Th>Member</Th><Th>Tiket</Th><Th>Jumlah</Th><Th>Sisa</Th><Th>Harga beli / jual</Th><Th>Invoice</Th><Th>Status</Th><Th>Dibuat</Th></tr></THead>
        <tbody>
          {quotas.length === 0 && <EmptyRow colSpan={8} text="Belum ada kuota member." />}
          {quotas.map((q) => (
            <tr key={q.id}>
              <Td><Link href={`/admin/affiliates/${q.affiliateId}`} className="font-semibold text-slate-800 hover:text-brand-600">{q.affiliate.name}</Link><p className="text-xs text-slate-400">{q.affiliate.code}</p></Td>
              <Td><p>{q.ticketType.name}</p><p className="text-xs text-slate-400">{q.ticketType.event.name}</p></Td>
              <Td>{number(q.quantity)}</Td>
              <Td className="font-semibold">{number(q.remaining)}</Td>
              <Td className="whitespace-nowrap">{rupiah(q.unitCost)} / {rupiah(q.unitSellPrice)}</Td>
              <Td>
                <Link href={`/admin/sales/${q.orderId}`} className="text-xs font-medium text-brand-600 hover:underline">{q.order.orderNo}</Link>
                {q.status === "PENDING_PAYMENT" && <Link href={`/bayar/${q.order.orderNo}`} target="_blank" className="block text-[11px] text-slate-400 hover:text-brand-600">Link invoice ↗</Link>}
              </Td>
              <Td><StatusBadge status={q.status} label={QUOTA_STATUS_LABEL[q.status]} /></Td>
              <Td className="whitespace-nowrap">{fmtDateTime(q.createdAt)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Pagination sp={sp} total={total} basePath="/admin/tickets" />
    </>
  );
}

async function SalesTab({ eventId, sp }: { eventId?: number; sp: SP }) {
  const { skip, take } = pageOf(sp);
  const where = eventId ? { ticketType: { eventId } } : {};
  const [sales, total] = await Promise.all([
    prisma.ticketSale.findMany({ where, skip, take, orderBy: { createdAt: "desc" }, include: { affiliate: true, ticketType: { include: { event: true } }, order: true } }),
    prisma.ticketSale.count({ where }),
  ]);
  return (
    <>
      <Table className="mt-4">
        <THead><tr><Th>Kode</Th><Th>Pembeli</Th><Th>Tiket</Th><Th>Qty</Th><Th>Harga</Th><Th>Kanal</Th><Th>Margin</Th><Th>Klaim</Th><Th>Waktu</Th></tr></THead>
        <tbody>
          {sales.length === 0 && <EmptyRow colSpan={9} text="Belum ada penjualan tiket." />}
          {sales.map((s) => (
            <tr key={s.id}>
              <Td><code className="text-xs">{s.ticketCode}</code></Td>
              <Td><p className="font-medium text-slate-800">{s.buyerName}</p><p className="text-xs text-slate-400">{s.buyerWhatsapp}</p></Td>
              <Td><p>{s.ticketType.name}</p><p className="text-xs text-slate-400">{s.ticketType.event.name}</p></Td>
              <Td>{number(s.quantity)}</Td>
              <Td>{rupiah(s.salePrice)}</Td>
              <Td>{s.channel === "AFFILIATE" ? <Badge tone="violet">Affiliate · {s.affiliate?.code}</Badge> : <Badge tone="blue">Pusat</Badge>}</Td>
              <Td>{rupiah(s.margin)}</Td>
              <Td>{s.channel === "AFFILIATE" ? (s.claimed ? <Badge tone="green">Sudah</Badge> : <Badge>Belum</Badge>) : "-"}</Td>
              <Td className="whitespace-nowrap">{fmtDateTime(s.createdAt)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Pagination sp={sp} total={total} basePath="/admin/tickets" />
    </>
  );
}

async function ClaimsTab({ admin }: { admin: CurrentAdmin }) {
  const [claims, claimable] = await Promise.all([
    prisma.ticketClaim.findMany({ orderBy: { createdAt: "desc" }, take: 300, include: { affiliate: true, ticketQuota: { include: { ticketType: { include: { event: { select: { id: true, name: true } } } } } } } }),
    prisma.ticketQuota.findMany({
      where: { sales: { some: { claimed: false, channel: "AFFILIATE", order: { status: "PAID" } } } },
      include: { affiliate: true, ticketType: { include: { event: true } } },
    }),
  ]);
  // Satu baris per member + event + status: klaim yang menunggu digabung (total tiket & nilai),
  // klaim yang sudah direview digabung per waktu review yang sama.
  type Payout = { type: string | null; provider: string; account: string; name: string | null } | null;
  type Group = { key: string; ids: number[]; member: string; event: string; jenis: string[]; tiket: number; total: number; status: string; note: string; reviewNote: string | null; reviewedBy: string | null; createdAt: Date; payout: Payout };
  const map = new Map<string, Group>();
  for (const c of claims) {
    const ev = c.ticketQuota?.ticketType.event;
    const batch = c.status === "PENDING" ? "" : (c.reviewedAt?.toISOString().slice(0, 16) ?? String(c.id));
    // Tujuan transfer ikut jadi kunci: klaim ke rekening berbeda tidak digabung.
    const key = `${c.affiliateId}|${ev?.id ?? 0}|${c.status}|${batch}|${c.payoutProvider ?? ""}|${c.payoutAccount ?? ""}`;
    const payout: Payout = c.payoutAccount ? { type: c.payoutType, provider: c.payoutProvider ?? "", account: c.payoutAccount, name: c.payoutName } : null;
    const g = map.get(key) ?? { key, ids: [], member: c.affiliate.name, event: ev?.name ?? "-", jenis: [], tiket: 0, total: 0, status: c.status, note: c.note ?? "", reviewNote: c.reviewNote, reviewedBy: c.reviewedBy, createdAt: c.createdAt, payout };
    g.ids.push(c.id);
    g.tiket += c.salesCount;
    g.total += c.amount;
    const jenis = c.ticketQuota?.ticketType.name;
    if (jenis && !g.jenis.includes(jenis)) g.jenis.push(jenis);
    if (c.createdAt > g.createdAt) g.createdAt = c.createdAt;
    map.set(key, g);
  }
  const groups = [...map.values()].sort((a, b) => Number(b.status === "PENDING") - Number(a.status === "PENDING") || b.createdAt.getTime() - a.createdAt.getTime());
  return (
    <>
      {can(admin, "ticket", "create") && (
        <ActionForm action={submitClaim} resetOnSuccess className="grid gap-3 border-b border-slate-100 p-5 md:grid-cols-3 md:items-end">
          <Field label="Kuota dengan penjualan belum diklaim" hint="Nilai klaim = total hasil penjualan tiket lunas yang belum diklaim.">
            <Select name="quotaId" required defaultValue="">
              <option value="">{claimable.length ? "Pilih kuota" : "Tidak ada penjualan yang bisa diklaim"}</option>
              {claimable.map((q) => <option key={q.id} value={q.id}>{q.affiliate.name} — {q.ticketType.event.name} / {q.ticketType.name}</option>)}
            </Select>
          </Field>
          <Field label="Catatan"><Input name="note" placeholder="Opsional" /></Field>
          <SubmitButton disabled={!claimable.length}>Buat klaim</SubmitButton>
        </ActionForm>
      )}
      <Table className="mt-2">
        <THead><tr><Th>Member</Th><Th>Event</Th><Th>Jenis tiket</Th><Th className="text-right">Tiket</Th><Th className="text-right">Total klaim</Th><Th>Transfer ke</Th><Th>Catatan</Th><Th>Status</Th><Th>Diajukan</Th><Th className="text-right">Aksi</Th></tr></THead>
        <tbody>
          {groups.length === 0 && <EmptyRow colSpan={10} text="Belum ada klaim." />}
          {groups.map((g) => (
            <tr key={g.key}>
              <Td className="font-medium text-slate-800">{g.member}</Td>
              <Td className="text-xs">{g.event}</Td>
              <Td className="text-xs">{g.jenis.join(", ") || "-"}</Td>
              <Td className="text-right">{number(g.tiket)}</Td>
              <Td className="text-right font-semibold">{rupiah(g.total)}{g.ids.length > 1 && <span className="block text-[11px] font-normal text-slate-400">{g.ids.length} klaim digabung</span>}</Td>
              <Td className="min-w-[170px] text-xs">
                {g.payout ? (
                  <>
                    <span className="block font-semibold text-slate-800">{g.payout.provider} <span className="font-normal text-slate-400">· {g.payout.type === "EWALLET" ? "E-wallet" : "Bank"}</span></span>
                    <span className="mt-0.5 flex items-center gap-1 font-mono text-slate-700">{g.payout.account} <CopyButton text={g.payout.account} /></span>
                    {g.payout.name && <span className="block text-slate-500">a.n. {g.payout.name}</span>}
                  </>
                ) : <span className="text-slate-400">Belum diisi member</span>}
              </Td>
              <Td className="max-w-[220px] text-xs text-slate-500">{g.note}{g.reviewNote && <span className="block">Review: {g.reviewNote}</span>}{g.reviewedBy && <span className="block text-slate-400">oleh {g.reviewedBy}</span>}</Td>
              <Td><StatusBadge status={g.status} label={CLAIM_STATUS_LABEL[g.status]} /></Td>
              <Td className="whitespace-nowrap">{fmtDateTime(g.createdAt)}</Td>
              <Td className="text-right">
                {g.status === "PENDING" && (
                  <div className="flex justify-end gap-1.5">
                    {can(admin, "ticket", "approve") && <ActionButton action={approveClaim} fields={{ ids: g.ids.join(",") }} label="Setujui" variant="success" confirm={`Setujui klaim ${g.member}: ${number(g.tiket)} tiket, total ${rupiah(g.total)}?${g.payout ? `\nTransfer ke ${g.payout.provider} ${g.payout.account}${g.payout.name ? ` a.n. ${g.payout.name}` : ""}.` : "\nMember belum mengisi rekening tujuan."}`} />}
                    {can(admin, "ticket", "reject") && <ActionButton action={rejectClaim} fields={{ ids: g.ids.join(",") }} label="Tolak" variant="danger" reasonPrompt="Alasan penolakan klaim:" />}
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}

async function ExpiryTab({ admin }: { admin: CurrentAdmin }) {
  const now = new Date();
  const policy = (await prisma.setting.findUnique({ where: { key: "ticket_expiry_policy" } }))?.value ?? "FORFEIT";
  const quotas = await prisma.ticketQuota.findMany({
    where: { OR: [{ status: "EXPIRED" }, { status: "ACTIVE", ticketType: { event: { startAt: { lt: now } } } }] },
    include: { affiliate: true, ticketType: { include: { event: true } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  return (
    <div className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Alert tone="amber">
          Kebijakan kedaluwarsa saat ini: <b>{policy === "RETURN_TO_CENTRAL" ? "Sisa kuota dikembalikan ke stok pusat" : "Sisa kuota hangus (FORFEIT)"}</b>. Ubah di Pengaturan (<code>ticket_expiry_policy</code>).
        </Alert>
        {can(admin, "ticket", "update") && <ActionButton action={runExpireQuotas} label="Proses kuota kedaluwarsa" variant="primary" size="md" confirm="Tandai semua kuota aktif dari event yang sudah berakhir sebagai kedaluwarsa?" />}
      </div>
      <Table>
        <THead><tr><Th>Member</Th><Th>Event / Tiket</Th><Th>Event berakhir</Th><Th>Sisa kuota</Th><Th>Status</Th></tr></THead>
        <tbody>
          {quotas.length === 0 && <EmptyRow colSpan={5} text="Tidak ada kuota yang kedaluwarsa / perlu diproses." />}
          {quotas.map((q) => (
            <tr key={q.id}>
              <Td className="font-medium text-slate-800">{q.affiliate.name}</Td>
              <Td><p>{q.ticketType.event.name}</p><p className="text-xs text-slate-400">{q.ticketType.name}</p></Td>
              <Td className="whitespace-nowrap">{fmtDateTime(q.ticketType.event.endAt ?? q.ticketType.event.startAt)}</Td>
              <Td>{number(q.remaining)}</Td>
              <Td><StatusBadge status={q.status} label={QUOTA_STATUS_LABEL[q.status]} /></Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

async function ReportTab({ eventId }: { eventId?: number }) {
  const rows = await ticketReport(eventId);
  const sum = rows.reduce(
    (a, r) => ({ stock: a.stock + r.type.stock, aff: a.aff + r.soldAffiliate, cen: a.cen + r.soldCentral, rev: a.rev + r.revenue, margin: a.margin + r.margin }),
    { stock: 0, aff: 0, cen: 0, rev: 0, margin: 0 },
  );
  return (
    <div>
      <CardHeader title="Laporan Penjualan Tiket" subtitle="Hanya penjualan dengan pembayaran lunas." />
      <Table className="mt-3">
        <THead><tr><Th>Event / Tiket</Th><Th>Stok</Th><Th>Dialokasikan</Th><Th>Terjual pusat</Th><Th>Terjual member</Th><Th>Sisa pusat</Th><Th>Sisa kuota member</Th><Th>Revenue</Th><Th>Margin member</Th></tr></THead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={9} />}
          {rows.map((r) => (
            <tr key={r.type.id}>
              <Td><p className="font-medium text-slate-800">{r.type.name}</p><p className="text-xs text-slate-400">{r.type.event.name}</p></Td>
              <Td>{stokLabel(r.type.stock)}</Td>
              <Td>{number(r.type.allocated)}</Td>
              <Td>{number(r.soldCentral)}</Td>
              <Td>{number(r.soldAffiliate)}</Td>
              <Td>{number(r.centralRemaining)}</Td>
              <Td>{number(r.affiliateRemaining)}</Td>
              <Td className="font-semibold">{rupiah(r.revenue)}</Td>
              <Td>{rupiah(r.margin)}</Td>
            </tr>
          ))}
          {rows.length > 0 && (
            <tr className="bg-slate-50 font-semibold">
              <Td>Total</Td><Td>{stokLabel(sum.stock)}</Td><Td /><Td>{number(sum.cen)}</Td><Td>{number(sum.aff)}</Td><Td /><Td /><Td>{rupiah(sum.rev)}</Td><Td>{rupiah(sum.margin)}</Td>
            </tr>
          )}
        </tbody>
      </Table>
    </div>
  );
}
