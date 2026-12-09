import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, SlidersHorizontal } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, rupiah } from "@/lib/format";
import { getBalances, totalOf } from "@/lib/services/wallet";
import { Card, CardHeader, PageHeader, Table, THead, Th, Td, EmptyRow, Badge, LinkButton, Field, Input, Select, Textarea, StatusBadge, Alert } from "@/components/ui";
import { FilterSelect, Pagination, pageOf, type SP } from "@/components/list";
import { ModalForm } from "@/components/f2/ModalForm";
import { LEDGER_LABEL, toQuery } from "@/components/f2/helpers";
import { btnClass } from "@/components/ui";
import { emptyBalance, ledgerWhere } from "../balance";
import { adjustWalletAction } from "../actions";

export const metadata = { title: "Detail Saldo Iklan" };

const TYPE_TONE: Record<string, "green" | "red" | "amber" | "violet" | "blue" | "slate"> = {
  COMMISSION_CREDIT: "green", COMMISSION_REVERSAL: "red", AD_BUDGET_ALLOCATION: "amber",
  AD_SPEND: "violet", AD_BUDGET_RETURN: "blue", MANUAL_ADJUSTMENT: "slate",
};

export default async function WalletDetail({ params, searchParams }: { params: Promise<{ affiliateId: string }>; searchParams: Promise<SP> }) {
  const admin = await requirePage("wallet");
  const affiliateId = parseInt((await params).affiliateId, 10);
  const sp = await searchParams;
  if (!affiliateId) notFound();
  const affiliate = await prisma.affiliate.findUnique({ where: { id: affiliateId }, include: { wallet: true } });
  if (!affiliate) notFound();

  const products = await prisma.product.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } });
  const balances = await getBalances(affiliateId);
  const total = totalOf(balances);
  const { skip, take } = pageOf(sp);
  const where = affiliate.wallet ? ledgerWhere(affiliate.wallet.id, sp) : { id: -1 };
  const [entries, count] = await Promise.all([
    prisma.walletLedger.findMany({
      where, skip, take, orderBy: { createdAt: "desc" },
      include: { product: { select: { code: true } }, commission: { select: { orderId: true } }, campaign: { select: { id: true, name: true } } },
    }),
    prisma.walletLedger.count({ where }),
  ]);

  return (
    <>
      <PageHeader
        title={`Saldo Iklan — ${affiliate.name}`}
        subtitle={<>{affiliate.code ?? "Belum ada kode"} · <StatusBadge status={affiliate.status} /></>}
        back={{ href: "/admin/wallets", label: "Saldo iklan" }}
        actions={
          <>
            {can(admin, "wallet", "export") && (
              <LinkButton href={`/admin/wallets/${affiliateId}/export${toQuery(sp)}`} variant="secondary" prefetch={false}>
                <Download className="h-4 w-4" /> Ekspor mutasi
              </LinkButton>
            )}
            {can(admin, "wallet", "update") && (
              <ModalForm label="Penyesuaian Saldo" icon={<SlidersHorizontal className="h-4 w-4" />} title="Penyesuaian Saldo Manual" action={adjustWalletAction} submitLabel="Simpan penyesuaian" confirm="Simpan penyesuaian saldo ini? Mutasi tidak dapat dihapus.">
                <input type="hidden" name="affiliateId" value={affiliateId} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Sumber saldo" required>
                    <Select name="productId" required>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.code}</option>)}
                    </Select>
                  </Field>
                  <Field label="Jenis" required>
                    <Select name="direction" defaultValue="CREDIT">
                      <option value="CREDIT">Tambah saldo (kredit)</option>
                      <option value="DEBIT">Kurangi saldo (debit)</option>
                    </Select>
                  </Field>
                </div>
                <Field label="Nominal (Rp)" required><Input name="amount" type="number" min={1} step={1} required /></Field>
                <Field label="Alasan" required hint="Wajib — tercatat di ledger dan audit log."><Textarea name="reason" required minLength={5} /></Field>
              </ModalForm>
            )}
          </>
        }
      />

      {!affiliate.wallet && <div className="mb-4"><Alert tone="amber">Affiliate ini belum memiliki wallet. Wallet dibuat otomatis saat komisi pertama masuk atau saat penyesuaian pertama.</Alert></div>}

      <div className="mb-5 grid gap-3 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Total saldo tersedia</p>
          <p className={`mt-1 text-2xl font-bold ${total.available < 0 ? "text-rose-600" : "text-slate-900"}`}>{rupiah(total.available)}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div><p className="text-slate-400">Dialokasikan</p><p className="font-semibold">{rupiah(total.allocated)}</p></div>
            <div><p className="text-slate-400">Terpakai</p><p className="font-semibold">{rupiah(total.spent)}</p></div>
            <div><p className="text-slate-400">Dibalik</p><p className="font-semibold">{rupiah(total.reversed)}</p></div>
          </div>
        </Card>
        {products.map((p) => {
          const b = balances.get(p.id) ?? emptyBalance(p.id);
          return (
            <Card key={p.id} className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Saldo {p.code}</p>
                <Badge tone="blue">{p.code}</Badge>
              </div>
              <p className={`mt-1 text-2xl font-bold ${b.available < 0 ? "text-rose-600" : "text-slate-900"}`}>{rupiah(b.available)}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div><p className="text-slate-400">Total kredit</p><p className="font-semibold">{rupiah(b.credited)}</p></div>
                <div><p className="text-slate-400">Dialokasikan</p><p className="font-semibold">{rupiah(b.allocated)}</p></div>
                <div><p className="text-slate-400">Terpakai</p><p className="font-semibold">{rupiah(b.spent)}</p></div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader title="Mutasi Saldo (Ledger)" subtitle="Saldo akhir = total kredit − total debit. Mutasi bersifat append-only." />
        <form method="get" className="flex flex-wrap items-center gap-2 px-5 py-4">
          <FilterSelect name="type" sp={sp} all="Semua jenis mutasi" options={Object.entries(LEDGER_LABEL)} />
          <FilterSelect name="product" sp={sp} all="Semua sumber" options={products.map((p) => [String(p.id), p.code])} />
          <button className={btnClass("secondary")}>Terapkan</button>
        </form>
        <Table>
          <THead>
            <tr><Th>Tanggal</Th><Th>Jenis</Th><Th>Sumber</Th><Th className="text-right">Nominal</Th><Th>Referensi</Th><Th>Keterangan</Th><Th>Oleh</Th></tr>
          </THead>
          <tbody>
            {entries.length === 0 && <EmptyRow colSpan={7} text="Belum ada mutasi." />}
            {entries.map((e) => {
              const credit = e.direction === "CREDIT";
              const neutral = e.type === "AD_SPEND"; // dialokasikan → terpakai (tidak mengubah saldo tersedia)
              return (
                <tr key={e.id}>
                  <Td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(e.createdAt)}</Td>
                  <Td><Badge tone={TYPE_TONE[e.type]}>{LEDGER_LABEL[e.type]}</Badge></Td>
                  <Td className="font-semibold">{e.product.code}</Td>
                  <Td className={`text-right font-semibold ${neutral ? "text-slate-600" : credit ? "text-emerald-600" : "text-rose-600"}`}>
                    {neutral ? "" : credit ? "+" : "−"}{rupiah(e.amount)}
                  </Td>
                  <Td className="text-xs">
                    {e.commission ? <Link href={`/admin/sales/${e.commission.orderId}`} className="text-brand-600 hover:underline">Order #{e.commission.orderId}</Link> : null}
                    {e.campaign ? <Link href={`/admin/ads/${e.campaign.id}`} className="text-brand-600 hover:underline">{e.campaign.name}</Link> : null}
                    {!e.commission && !e.campaign && <span className="text-slate-300">—</span>}
                  </Td>
                  <Td className="max-w-[280px] text-xs text-slate-600">{e.note ?? "-"}</Td>
                  <Td className="text-xs text-slate-500">{e.createdBy ?? "SYSTEM"}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pagination sp={sp} total={count} basePath={`/admin/wallets/${affiliateId}`} />
      </Card>
    </>
  );
}
