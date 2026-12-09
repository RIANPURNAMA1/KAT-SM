import Link from "next/link";
import { Download, Plus, Users, UserCheck, Percent, Clock } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { FOLLOW_UP_LABEL, LEAD_PAY_LABEL } from "@/lib/services/lead";
import { Card, PageHeader, StatCard, StatusBadge, Table, THead, Th, Td, EmptyRow, Field, Input, Select, LinkButton } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, type SP } from "@/components/list";
import { PeriodFilter } from "@/components/PeriodFilter";
import { ModalForm } from "@/components/f2/ModalForm";
import { pct, SOURCE_LABEL, toQuery } from "@/components/f2/helpers";
import { leadWhere } from "./query";
import { createLeadAction } from "./actions";

export const metadata = { title: "Leads" };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("lead");
  const sp = await searchParams;
  const { where, period } = leadWhere(sp);
  const { skip, take } = pageOf(sp);

  const [rows, total, paid, converted, pending, products, affiliates] = await Promise.all([
    prisma.lead.findMany({
      where, skip, take, orderBy: { createdAt: "desc" },
      include: { product: { select: { code: true } }, affiliate: { select: { id: true, name: true, code: true } } },
    }),
    prisma.lead.count({ where }),
    prisma.lead.count({ where: { ...where, paymentStatus: "PAID" } }),
    prisma.lead.count({ where: { ...where, followUpStatus: "CONVERTED" } }),
    prisma.lead.count({ where: { ...where, paymentStatus: { in: ["UNPAID", "PENDING"] } } }),
    prisma.product.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    prisma.affiliate.findMany({ where: { code: { not: null } }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true } }),
  ]);

  return (
    <>
      <PageHeader
        title="Leads"
        subtitle="Semua orang yang mengisi formulir pendaftaran, walaupun belum membayar."
        actions={
          <>
            <PeriodFilter label={period.label} defaultKey="all" />
            {can(admin, "lead", "export") && (
              <LinkButton href={`/admin/leads/export${toQuery(sp)}`} variant="secondary" prefetch={false}>
                <Download className="h-4 w-4" /> Ekspor
              </LinkButton>
            )}
            {can(admin, "lead", "create") && (
              <ModalForm label="Tambah Lead" icon={<Plus className="h-4 w-4" />} title="Tambah Lead Manual" action={createLeadAction}>
                <Field label="Produk" required>
                  <Select name="productId" required>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
                  </Select>
                </Field>
                <Field label="Nama lengkap" required><Input name="name" required /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Nomor WhatsApp" required><Input name="whatsapp" required placeholder="08xxxxxxxxxx" /></Field>
                  <Field label="Email"><Input name="email" type="email" /></Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Kota"><Input name="city" /></Field>
                  <Field label="Kode affiliate" hint="Opsional, mis. AFF001"><Input name="referralCode" /></Field>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="createOrder" defaultChecked className="h-4 w-4 rounded border-slate-300" />
                  Buat order pendaftaran (invoice) sekaligus
                </label>
              </ModalForm>
            )}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Total Leads" value={total.toLocaleString("id-ID")} icon={<Users className="h-5 w-5" />} hint={period.label} />
        <StatCard label="Sudah Bayar (PAID)" value={paid.toLocaleString("id-ID")} icon={<UserCheck className="h-5 w-5" />} tone="green" />
        <StatCard label="Konversi Leads → Bayar" value={pct(paid, total)} icon={<Percent className="h-5 w-5" />} tone="cyan" hint={`${converted} berstatus Konversi`} />
        <StatCard label="Belum / Menunggu Bayar" value={pending.toLocaleString("id-ID")} icon={<Clock className="h-5 w-5" />} tone="amber" />
      </div>

      <Card>
        <FilterBar sp={sp} placeholder="Cari nama, WhatsApp, email, kode referral...">
          <FilterSelect name="product" sp={sp} all="Semua produk" options={products.map((p) => [String(p.id), p.code])} />
          <FilterSelect name="affiliate" sp={sp} all="Semua affiliate" options={[["none", "Tanpa affiliate"], ...affiliates.map((a) => [String(a.id), `${a.code} — ${a.name}`] as [string, string])]} />
          <FilterSelect name="followUp" sp={sp} all="Status follow-up" options={Object.entries(FOLLOW_UP_LABEL)} />
          <FilterSelect name="payment" sp={sp} all="Status bayar" options={Object.entries(LEAD_PAY_LABEL)} />
        </FilterBar>
        <Table>
          <THead>
            <tr>
              <Th>Lead</Th><Th>Produk</Th><Th>Affiliate</Th><Th>Sumber</Th><Th>Follow-up</Th><Th>Pembayaran</Th><Th>Tanggal</Th>
            </tr>
          </THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={7} />}
            {rows.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50/60">
                <Td>
                  <Link href={`/admin/leads/${l.id}`} className="font-semibold text-slate-900 hover:text-brand-600">{l.name}</Link>
                  <div className="text-xs text-slate-500">+{l.whatsapp}{l.email ? ` · ${l.email}` : ""}</div>
                </Td>
                <Td><span className="font-medium">{l.product.code}</span></Td>
                <Td>
                  {l.affiliate ? (
                    <Link href={`/admin/affiliates/${l.affiliate.id}`} className="hover:text-brand-600">
                      <div className="font-medium">{l.affiliate.name}</div>
                      <div className="text-xs text-slate-500">{l.affiliate.code}</div>
                    </Link>
                  ) : <span className="text-xs text-slate-400">Langsung / pusat</span>}
                </Td>
                <Td className="text-xs">{SOURCE_LABEL[l.source] ?? l.source}</Td>
                <Td><StatusBadge status={l.followUpStatus} label={FOLLOW_UP_LABEL[l.followUpStatus]} /></Td>
                <Td><StatusBadge status={l.paymentStatus} label={LEAD_PAY_LABEL[l.paymentStatus]} /></Td>
                <Td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(l.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/leads" />
      </Card>
    </>
  );
}
