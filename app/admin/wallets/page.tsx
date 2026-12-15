import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Download, Wallet, PiggyBank, Megaphone, Coins } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { rupiah } from "@/lib/format";
import { Card, CardHeader, PageHeader, StatCard, Table, THead, Th, Td, EmptyRow, LinkButton, Avatar, StatusBadge } from "@/components/ui";
import { FilterBar, Pagination, pageOf, sp1, type SP } from "@/components/list";
import { toQuery } from "@/components/f2/helpers";
import { balancesByProduct, emptyBalance } from "./balance";

export const metadata = { title: "Saldo Iklan" };

export default async function WalletsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("wallet");
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const q = sp1(sp, "q");

  const where: Prisma.WalletWhereInput = q ? { affiliate: { OR: [{ name: { contains: q } }, { code: { contains: q } }] } } : {};
  const [products, global, wallets, total] = await Promise.all([
    prisma.product.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    balancesByProduct(),
    prisma.wallet.findMany({
      where, skip, take, orderBy: { affiliate: { name: "asc" } },
      include: { affiliate: { select: { id: true, name: true, code: true, status: true, photoUrl: true } } },
    }),
    prisma.wallet.count({ where }),
  ]);
  const perWallet = await Promise.all(wallets.map((w) => balancesByProduct({ walletId: w.id })));

  const sum = { credited: 0, available: 0, allocated: 0, spent: 0 };
  for (const b of global.values()) {
    sum.credited += b.credited; sum.available += b.available; sum.allocated += b.allocated; sum.spent += b.spent;
  }

  return (
    <>
      <PageHeader
        title="Saldo Iklan"
        subtitle="Advertising Wallet member — bersumber dari komisi BDK & AJS. Saldo dihitung dari ledger mutasi."
        actions={can(admin, "wallet", "export") && (
          <LinkButton href={`/admin/wallets/export${toQuery(sp)}`} variant="secondary" prefetch={false}>
            <Download className="h-4 w-4" /> Ekspor
          </LinkButton>
        )}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Total Kredit (Komisi + Penyesuaian)" value={rupiah(sum.credited)} icon={<Coins className="h-5 w-5" />} />
        <StatCard label="Saldo Tersedia" value={rupiah(sum.available)} icon={<Wallet className="h-5 w-5" />} tone="green" />
        <StatCard label="Dialokasikan ke Iklan" value={rupiah(sum.allocated)} icon={<PiggyBank className="h-5 w-5" />} tone="amber" hint="Belum terpakai" />
        <StatCard label="Sudah Dibelanjakan" value={rupiah(sum.spent)} icon={<Megaphone className="h-5 w-5" />} tone="violet" />
      </div>

      <div className="mb-5 grid gap-3 md:grid-cols-2">
        {products.map((p) => {
          const b = global.get(p.id) ?? emptyBalance(p.id);
          const base = Math.max(1, b.available + b.allocated + b.spent);
          return (
            <Card key={p.id} className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900">Saldo {p.code}</p>
                <p className="text-xs text-slate-400">{p.name}</p>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{rupiah(b.available)} <span className="text-xs font-medium text-slate-400">tersedia</span></p>
              <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div className="bg-brand-500" style={{ width: `${(Math.max(0, b.available) / base) * 100}%` }} />
                <div className="bg-sky2-400" style={{ width: `${(Math.max(0, b.allocated) / base) * 100}%` }} />
                <div className="bg-slate-300" style={{ width: `${(Math.max(0, b.spent) / base) * 100}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-brand-500" />Tersedia {rupiah(b.available)}</span>
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-sky2-400" />Dialokasikan {rupiah(b.allocated)}</span>
                <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-300" />Terpakai {rupiah(b.spent)}</span>
              </div>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader title="Saldo per Member" subtitle="Klik member untuk melihat mutasi & melakukan penyesuaian." />
        <FilterBar sp={sp} placeholder="Cari nama atau kode member..." />
        <Table>
          <THead>
            <tr>
              <Th>Member</Th>
              {products.map((p) => <Th key={p.id} className="text-right">{p.code}: Tersedia / Alokasi / Terpakai</Th>)}
              <Th className="text-right">Total Tersedia</Th>
            </tr>
          </THead>
          <tbody>
            {wallets.length === 0 && <EmptyRow colSpan={products.length + 2} />}
            {wallets.map((w, i) => {
              const m = perWallet[i];
              let totalAvail = 0;
              for (const b of m.values()) totalAvail += b.available;
              return (
                <tr key={w.id} className="hover:bg-slate-50/60">
                  <Td>
                    <Link href={`/admin/wallets/${w.affiliate.id}`} className="flex items-center gap-2.5 hover:text-brand-600">
                      <Avatar name={w.affiliate.name} src={w.affiliate.photoUrl} />
                      <span>
                        <span className="block font-medium">{w.affiliate.name}</span>
                        <span className="block text-xs text-slate-500">{w.affiliate.code}</span>
                      </span>
                      {w.affiliate.status !== "APPROVED" && <StatusBadge status={w.affiliate.status} />}
                    </Link>
                  </Td>
                  {products.map((p) => {
                    const b = m.get(p.id) ?? emptyBalance(p.id);
                    return (
                      <Td key={p.id} className="text-right text-xs">
                        <span className="font-semibold text-slate-900">{rupiah(b.available)}</span>
                        <span className="text-slate-400"> / {rupiah(b.allocated)} / {rupiah(b.spent)}</span>
                      </Td>
                    );
                  })}
                  <Td className={`text-right font-bold ${totalAvail < 0 ? "text-rose-600" : "text-emerald-600"}`}>{rupiah(totalAvail)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/wallets" />
      </Card>
    </>
  );
}
