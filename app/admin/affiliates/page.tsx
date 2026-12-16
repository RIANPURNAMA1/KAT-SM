import Link from "next/link";
import { Download, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDate, number, rupiah } from "@/lib/format";
import { Avatar, Card, EmptyRow, LinkButton, PageHeader, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, Tabs, pageOf, sp1, type SP } from "@/components/list";
import { CreateAffiliateButton, EditAffiliateButton, ReviewButtons } from "@/components/affiliate/AffiliateForms";
import { AFFILIATE_STATUS_LABEL, affiliateEvents, affiliateStats, type AffiliateStat, type StatPart } from "@/lib/services/affiliate";
import { getBalancesByAffiliate } from "@/lib/services/wallet";
import { affiliateWhere } from "./filters";
import { CopyLink } from "@/app/member/CopyLink";

export const metadata = { title: "Member" };

export default async function AffiliatesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("affiliate");
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const where = affiliateWhere(sp);
  const status = sp1(sp, "status");
  // Sumber angka Klik/Leads/Transaksi/Komisi: semua (total), program saja, atau event saja.
  const sumber = ["program", "event"].includes(sp1(sp, "sumber")) ? (sp1(sp, "sumber") as "program" | "event") : "";

  const [rows, total, counts, provinces, balances] = await Promise.all([
    prisma.affiliate.findMany({
      where, skip, take, orderBy: [{ createdAt: "desc" }],
      include: { products: { include: { product: { select: { code: true } } } } },
    }),
    prisma.affiliate.count({ where }),
    prisma.affiliate.groupBy({ by: ["status"], _count: true }),
    prisma.affiliate.findMany({ where: { province: { not: null } }, distinct: ["province"], select: { province: true }, orderBy: { province: "asc" } }),
    getBalancesByAffiliate(),
  ]);
  const [stats, events] = await Promise.all([affiliateStats(rows.map((r) => r.id)), affiliateEvents(rows.map((r) => r.id))]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const canApprove = can(admin, "affiliate", "approve");
  const canReject = can(admin, "affiliate", "reject");
  const canUpdate = can(admin, "affiliate", "update");
  const all = counts.reduce((a, c) => a + c._count, 0);

  const base = (s: string) => {
    const u = new URLSearchParams();
    if (s) u.set("status", s);
    const q = sp1(sp, "q");
    if (q) u.set("q", q);
    return `/admin/affiliates${u.size ? `?${u}` : ""}`;
  };
  const exportQs = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" && v && k !== "page" ? [[k, v]] : []))).toString();

  return (
    <>
      <PageHeader
        title="Member"
        subtitle="Kelola pendaftaran, verifikasi, status, dan performa member."
        actions={
          <>
            <LinkButton href="/daftar-member" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Form Pendaftaran</LinkButton>
            {can(admin, "affiliate", "export") && (
              <a href={`/admin/affiliates/export${exportQs ? `?${exportQs}` : ""}`} className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Download className="h-4 w-4" /> Ekspor
              </a>
            )}
            {can(admin, "affiliate", "create") && <CreateAffiliateButton />}
          </>
        }
      />
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-slate-900">Link pendaftaran member</h2>
            <p className="mt-0.5 text-xs text-slate-500">Bagikan link ini ke calon member. Mereka mengisi data sendiri, lalu Anda verifikasi di sini.</p>
          </div>
          <div className="flex w-full items-center gap-2 rounded-full border border-slate-200/80 bg-white/70 py-1 pl-4 pr-1 sm:w-auto sm:min-w-[22rem]">
            <p className="min-w-0 flex-1 truncate font-mono text-xs text-slate-500">/daftar-member</p>
            <CopyLink path="/daftar-member" />
          </div>
        </div>
      </Card>
      <Card>
        <Tabs
          active={status}
          items={[
            { key: "", label: "Semua", href: base(""), count: all },
            ...["PENDING", "APPROVED", "REJECTED", "SUSPENDED", "INACTIVE"].map((s) => ({ key: s, label: AFFILIATE_STATUS_LABEL[s], href: base(s), count: countOf(s) })),
          ]}
        />
        <FilterBar sp={sp} placeholder="Cari nama, kode, email, WA, kota...">
          {status && <input type="hidden" name="status" value={status} />}
          <FilterSelect name="province" sp={sp} all="Semua provinsi" options={provinces.map((p) => [p.province!, p.province!])} />
          <FilterSelect name="sumber" sp={sp} all="Program + Event" options={[["program", "Program saja"], ["event", "Event saja"]]} />
        </FilterBar>
        <Table>
          <THead>
            <tr>
              <Th>Member</Th><Th>Kode</Th><Th>Kontak</Th><Th>{sumber === "event" ? "Event" : sumber === "program" ? "Program" : "Produk"}</Th><Th>Status</Th>
              <Th className="text-right">Klik</Th><Th className="text-right">{sumber === "event" ? "Pendaftar" : "Leads"}</Th><Th className="text-right">Transaksi</Th>
              <Th className="text-right">{sumber === "event" ? "Margin tiket" : "Komisi"}</Th><Th className="text-right">Saldo Iklan</Th><Th>Daftar</Th><Th className="text-right">Aksi</Th>
            </tr>
          </THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={12} />}
            {rows.map((a) => {
              const s = stats.get(a.id)!;
              return (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <Td>
                    <Link href={`/admin/affiliates/${a.id}`} className="flex items-center gap-2.5">
                      <Avatar name={a.name} src={a.photoUrl} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-slate-900 hover:text-brand-600">{a.name}</span>
                        <span className="block truncate text-xs text-slate-400">{[a.city, a.province].filter(Boolean).join(", ") || "-"}</span>
                      </span>
                    </Link>
                  </Td>
                  <Td className="font-mono text-xs">{a.code ?? "-"}</Td>
                  <Td><span className="block text-xs">{a.whatsapp}</span><span className="block text-xs text-slate-400">{a.email}</span></Td>
                  <Td className="max-w-[14rem] text-xs">
                    {sumber !== "event" && a.products.length > 0 && <span className="block font-medium text-slate-700">{a.products.map((p) => p.product.code).join(", ")}</span>}
                    {sumber !== "program" && <DaftarEvent list={events.get(a.id) ?? []} />}
                  </Td>
                  <Td><StatusBadge status={a.status} label={AFFILIATE_STATUS_LABEL[a.status]} /></Td>
                  <Td className="text-right">{number(nilai(s, sumber, "clicks"))}</Td>
                  <Td className="text-right">{number(nilai(s, sumber, "leads"))}</Td>
                  <Td className="text-right">{number(nilai(s, sumber, "paid"))}</Td>
                  <Td className="text-right">{rupiah(nilai(s, sumber, "commission"))}</Td>
                  <Td className="text-right">{rupiah(balances.get(a.id)?.available ?? 0)}</Td>
                  <Td className="whitespace-nowrap text-xs">{fmtDate(a.createdAt)}</Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1.5">
                      {(a.status === "PENDING" || a.status === "REJECTED") && (
                        <ReviewButtons size="sm" id={a.id} canApprove={canApprove} canReject={canReject} allowReject={a.status === "PENDING"} />
                      )}
                      {canUpdate && (
                        <EditAffiliateButton
                          size="sm"
                          a={{ id: a.id, name: a.name, whatsapp: a.whatsapp, email: a.email, gender: a.gender, birthDate: a.birthDate ? a.birthDate.toISOString().slice(0, 10) : null, address: a.address, addressKorea: a.addressKorea, emergencyRelation: a.emergencyRelation, emergencyPhone: a.emergencyPhone, enagicId: a.enagicId, sponsor: a.sponsor, notes: a.notes }}
                        />
                      )}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/affiliates" />
      </Card>
    </>
  );
}

/** Angka sesuai filter sumber: total, program saja, atau event saja. */
const nilai = (s: AffiliateStat, sumber: "" | "program" | "event", k: keyof StatPart) => (sumber ? s[sumber][k] : s[k]);

/** Nama event yang dipromosikan member (maks. 2, sisanya "+N event"). Kosong bila tidak ada. */
function DaftarEvent({ list }: { list: { id: number; name: string }[] }) {
  if (list.length === 0) return null;
  const tampil = list.slice(0, 2);
  return (
    <span className="mt-0.5 block text-slate-500" title={list.map((e) => e.name).join(", ")}>
      {tampil.map((e) => <span key={e.id} className="block truncate">{e.name}</span>)}
      {list.length > 2 && <span className="block text-slate-400">+{list.length - 2} event lain</span>}
    </span>
  );
}
