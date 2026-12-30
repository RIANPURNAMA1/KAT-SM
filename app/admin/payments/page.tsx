import Link from "next/link";
import type { Prisma, PaymentStatus } from "@prisma/client";
import { FileText, AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, rupiah } from "@/lib/format";
import { resolvePeriod, inPeriod } from "@/lib/period";
import { Card, PageHeader, StatusBadge, Table, THead, Th, Td, EmptyRow, Badge } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { FilterBar, Pagination, Tabs, pageOf, sp1, type SP } from "@/components/list";
import { PeriodFilter } from "@/components/PeriodFilter";
import { ORDER_TYPE_LABEL, PAYMENT_STATUS_LABEL } from "@/components/f2/helpers";
import { bdkBuktiUrl, bdkConfigured, bdkPayList, bdkPayStats, type BdkPayRow } from "@/lib/bdk";
import { PayActions } from "@/app/admin/bdk/pembayaran/PayActions";
import { bdkApi, bdkApiConfigured } from "@/lib/bdk-api";
import { AI_VERIFIER } from "@/lib/ai-verifier";
import { aiEnabled, getKatAiQueue, sweepPendingProofs } from "@/lib/services/ai-screening";
import { AiQueueButton, type AiData } from "@/app/admin/bdk/pembayaran/AiQueue";
import { BdkPayView } from "@/app/admin/bdk/pembayaran/BdkPayView";
import { approvePaymentAction, recheckPaymentAction, rejectPaymentAction } from "./actions";

export const metadata = { title: "Pembayaran" };

const TABS: { key: string; label: string }[] = [
  { key: "PENDING_VERIFICATION", label: "Perlu Verifikasi" },
  { key: "PAID", label: "Disetujui" },
  { key: "REJECTED", label: "Ditolak" },
  { key: "ALL", label: "Semua" },
];

// Pengelompokan pembayaran: program berbayar (mis. BDK) vs pembelian tiket event.
const GROUPS: { key: string; label: string; types: ("PRODUCT" | "TICKET_QUOTA" | "TICKET")[] }[] = [
  { key: "program", label: "Program Berbayar (BDK)", types: ["PRODUCT"] },
  { key: "tiket", label: "Pembelian Tiket Event", types: ["TICKET_QUOTA", "TICKET"] },
];

/** Siapa yang mengonfirmasi transfer: AI (otomatis) atau admin (manual). Belum diproses = transfer biasa. */
function MetodeTransfer({ oleh, admin }: { oleh: "ai" | "admin" | null; admin?: string | null }) {
  if (!oleh) return <Badge tone="slate">Transfer</Badge>;
  return (
    <>
      <Badge tone={oleh === "ai" ? "cyan" : "slate"}>{oleh === "ai" ? "AI" : "Manual"}</Badge>
      <div className="mt-1 whitespace-nowrap text-[11px] text-slate-500">{oleh === "ai" ? "Dikonfirmasi AI" : admin ? `oleh ${admin}` : "oleh admin"}</div>
    </>
  );
}

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("payment");
  const sp = await searchParams;
  const status = sp1(sp, "status") || "PENDING_VERIFICATION";
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") }, "all");
  const { skip, take } = pageOf(sp);
  const q = sp1(sp, "q");
  const bdkOn = bdkConfigured() && can(admin, "lead", "view");

  const grup = GROUPS.find((g) => g.key === sp1(sp, "grup"))?.key ?? "";
  const search: Prisma.PaymentWhereInput = { createdAt: inPeriod(period) };
  if (q) search.order = { OR: [{ orderNo: { contains: q } }, { customerName: { contains: q } }, { customerWhatsapp: { contains: q } }] };
  // Data KAT SM di halaman ini hanya tiket event; pembayaran program BDK diambil dari sistem BDK.
  const TIKET = ["TICKET_QUOTA", "TICKET"] as const;
  const groupOf = (_k: string): Prisma.PaymentWhereInput => ({ AND: [search, { order: { type: { in: [...TIKET] } } }] });
  const base = groupOf(grup);
  const where: Prisma.PaymentWhereInput = status === "ALL" ? base : { ...base, status: status as PaymentStatus };

  const merged = grup === "" && bdkOn;
  const BDK_OF: Record<string, "menunggu" | "dikonfirmasi" | "ditolak" | null> = { PENDING_VERIFICATION: "menunggu", PAID: "dikonfirmasi", REJECTED: "ditolak", ALL: null };
  const bdkStatus = BDK_OF[status];
  const bdkRowsP: Promise<{ rows: BdkPayRow[]; total: number } | null> = merged && bdkStatus !== undefined
    ? bdkPayList({ status: bdkStatus ?? "", search: q, skip: 0, take: 500 }).catch(() => null) : Promise.resolve(null);
  const [rows, total, counts, groupCounts] = await Promise.all([
    prisma.payment.findMany({
      where, skip: merged ? 0 : skip, take: merged ? 500 : take,
      orderBy: { createdAt: status === "PENDING_VERIFICATION" ? "asc" : "desc" },
      include: { order: { include: { affiliate: { select: { name: true, code: true } }, product: { select: { code: true } }, ticketType: { select: { name: true, event: { select: { name: true } } } } } } },
    }),
    prisma.payment.count({ where }),
    prisma.payment.groupBy({ by: ["status"], where: base, _count: true }),
    Promise.all(["", ...GROUPS.map((g) => g.key)].map((k) => prisma.payment.count({ where: status === "ALL" ? groupOf(k) : { ...groupOf(k), status: status as PaymentStatus } }))),
  ]);
  const bdkStats = bdkOn ? await bdkPayStats().catch(() => null) : null;
  const bdkCountOf = (k: string) => (!merged || !bdkStats ? 0 : k === "ALL" ? bdkStats.total : k === "PENDING_VERIFICATION" ? bdkStats.menunggu : k === "PAID" ? bdkStats.dikonfirmasi : k === "REJECTED" ? bdkStats.ditolak : 0);
  const countOf = (k: string) => (k === "ALL" ? counts.reduce((a, c) => a + c._count, 0) : counts.find((c) => c.status === k)?._count ?? 0) + bdkCountOf(k);
  const canVerify = can(admin, "payment", "verify");
  const tabHref = (k: string) => {
    const u = new URLSearchParams();
    u.set("status", k);
    if (q) u.set("q", q);
    if (grup) u.set("grup", grup);
    for (const key of ["period", "from", "to"]) { const v = sp1(sp, key); if (v) u.set(key, v); }
    return `/admin/payments?${u.toString()}`;
  };

  // Kelompok program berbayar = pembayaran dari sistem BDK itu sendiri (sama dengan admin BDK).
  // Chip: Semua = tiket KAT SM + BDK; Program = BDK; Tiket = KAT SM.
  const bdkInStatus = (k: string) => (!bdkStats ? 0 : k === "ALL" ? bdkStats.total : k === "PENDING_VERIFICATION" ? bdkStats.menunggu : k === "PAID" ? bdkStats.dikonfirmasi : k === "REJECTED" ? bdkStats.ditolak : 0);
  groupCounts[0] = groupCounts[2] + bdkInStatus(status);
  groupCounts[1] = bdkStats ? bdkStats.total : 0;
  const grupHref = (k: string) => {
    const u = new URLSearchParams();
    if (k !== "program") u.set("status", status);
    if (k) u.set("grup", k);
    if (q) u.set("q", q);
    for (const key of ["period", "from", "to"]) { const v = sp1(sp, key); if (v) u.set(key, v); }
    return `/admin/payments?${u.toString()}`;
  };
  const chips = [{ key: "", label: "Semua jenis" }, ...GROUPS];

  // Antrian AI gabungan: bukti tiket (KAT SM) + antrian BDK bila tampilan memuat keduanya.
  void sweepPendingProofs();
  const kat = getKatAiQueue();
  const OFFSET = 1_000_000_000; // supaya id tiket tidak bentrok dengan id pembayaran BDK
  const aiData: AiData = {
    antrian: kat.antrian.map((a) => ({ id: a.id + OFFSET, nama: `${a.nama} (tiket)`, jumlah: a.jumlah, sejak: a.sejak, perluCek: false })),
    riwayat: kat.riwayat.map((h) => ({ id: h.id + OFFSET, nama: `${h.nama} (tiket)`, jumlah: h.jumlah, hasil: h.hasil === "disetujui" ? "disetujui" as const : "manual" as const, catatan: h.catatan, selesai: h.selesai })),
  };
  if (merged && bdkApiConfigured()) {
    const r = await bdkApi<{ antrian: { id: number; nama: string; jumlah: number; sejak: number }[]; riwayat: { id: number; nama: string; jumlah: number; hasil: string; catatan: string; selesai: number }[] }>("GET", "/pembayaran/antrian-ai");
    if (r.ok) {
      aiData.antrian.push(...r.data.antrian.map((a) => ({ id: a.id, nama: `${a.nama} (BDK)`, jumlah: a.jumlah, sejak: a.sejak, perluCek: false })));
      aiData.riwayat.push(...r.data.riwayat.map((h) => ({ id: h.id, nama: `${h.nama} (BDK)`, jumlah: h.jumlah, hasil: (h.hasil === "disetujui" ? "disetujui" : "manual") as "disetujui" | "manual", catatan: h.catatan, selesai: h.selesai })));
    }
    aiData.riwayat.sort((a, b) => b.selesai - a.selesai);
  }

  // Daftar gabungan: pembayaran tiket (KAT SM) + pembayaran BDK, urut waktu.
  const bdkResult = await bdkRowsP;
  type Item = { kind: "kat"; p: (typeof rows)[number]; at: number } | { kind: "bdk"; r: BdkPayRow; at: number };
  let items: Item[] = rows.map((p) => ({ kind: "kat" as const, p, at: p.createdAt.getTime() }));
  let shownTotal = total;
  if (merged) {
    items = [...items, ...(bdkResult?.rows ?? []).map((r) => ({ kind: "bdk" as const, r, at: r.createdAt.getTime() }))];
    items.sort((a, b) => (status === "PENDING_VERIFICATION" ? a.at - b.at : b.at - a.at));
    shownTotal = items.length;
    items = items.slice(skip, skip + take);
  }
  const bdkTone = { menunggu: "PENDING_VERIFICATION", dikonfirmasi: "PAID", ditolak: "REJECTED" } as const;
  const bdkLabel = { menunggu: "Menunggu Verifikasi", dikonfirmasi: "Lunas", ditolak: "Ditolak" } as const;
  const canBdkWrite = can(admin, "lead", "update") && bdkApiConfigured();

  return (
    <>
      <PageHeader
        title="Pembayaran"
        subtitle="Verifikasi bukti transfer manual dan pantau pembayaran payment gateway."
        actions={<div className="flex items-center gap-2">{grup !== "program" && <AiQueueButton data={aiData} />}<PeriodFilter label={period.label} defaultKey="all" /></div>}
      />
      {grup === "program" && bdkOn ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap gap-2 px-4 pt-4">
            {chips.map((c, i) => (
              <Link key={c.key} href={grupHref(c.key)} className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${grup === c.key ? "border-primary bg-primary text-white" : "border-slate-200/80 bg-white text-ink-700 hover:border-slate-300"}`}>
                {c.label}<span className={`rounded-full px-1.5 py-0.5 text-[10px] ${grup === c.key ? "bg-white/25" : "bg-slate-100 text-slate-600"}`}>{groupCounts[i]}</span>
              </Link>
            ))}
          </div>
          <p className="px-4 pt-3 text-xs text-slate-500">Pembayaran Konsultasi Online dari sistem Bisnis di Korea. Konfirmasi atau tolak langsung dari sini; peserta mendapat email setelah disetujui.</p>
          <div className="p-4"><BdkPayView sp={sp} basePath="/admin/payments" extra={{ grup: "program" }} embedded /></div>
        </Card>
      ) : (
      <Card>
        <Tabs active={status} items={TABS.map((t) => ({ key: t.key, label: t.label, href: tabHref(t.key), count: countOf(t.key) }))} />
        <div className="flex flex-wrap gap-2 px-4 pt-4">
          {chips.map((c, i) => (
            <Link key={c.key} href={grupHref(c.key)} className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${grup === c.key ? "border-primary bg-primary text-white" : "border-slate-200/80 bg-white text-ink-700 hover:border-slate-300"}`}>
              {c.label}<span className={`rounded-full px-1.5 py-0.5 text-[10px] ${grup === c.key ? "bg-white/25" : "bg-slate-100 text-slate-600"}`}>{groupCounts[i]}</span>
            </Link>
          ))}
        </div>
        <FilterBar sp={sp} placeholder="Cari no. order, nama pelanggan, WhatsApp...">
          <input type="hidden" name="status" value={status} />
          {grup && <input type="hidden" name="grup" value={grup} />}
        </FilterBar>
        <Table>
          <THead>
            <tr><Th>Bukti</Th><Th>Order</Th><Th>Pelanggan</Th><Th className="text-right">Dibayar / Invoice</Th><Th>Metode</Th><Th>Status</Th><Th>Waktu</Th><Th className="text-right">Aksi</Th></tr>
          </THead>
          <tbody>
            {items.length === 0 && <EmptyRow colSpan={8} text={status === "PENDING_VERIFICATION" ? "Tidak ada pembayaran yang menunggu verifikasi. 🎉" : "Belum ada data."} />}
            {items.map((it) => {
              if (it.kind === "bdk") {
                const r = it.r;
                return (
                  <tr key={`b${r.id}`} className="hover:bg-slate-50/60">
                    <Td>
                      <a href={bdkBuktiUrl(r.bukti)} target="_blank" rel="noopener noreferrer" className="block h-14 w-12 overflow-hidden rounded-lg border border-slate-200 bg-slate-50" title="Buka bukti">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={bdkBuktiUrl(r.bukti)} alt="Bukti" className="h-full w-full object-cover" />
                      </a>
                    </Td>
                    <Td>
                      <Link href="/admin/bdk/pembayaran" className="font-mono text-xs font-semibold text-brand-600 hover:underline">BDK-{r.id}</Link>
                      <div className="mt-0.5"><span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10.5px] font-semibold text-sky-700">Program BDK</span> <span className="text-[11px] text-slate-400">Konsultasi Online</span></div>
                    </Td>
                    <Td>
                      <div className="font-medium text-slate-900">{r.nama}</div>
                      <div className="text-xs text-slate-500">{[r.pengirim, r.channel].filter(Boolean).join(" · ") || r.whatsapp}</div>
                    </Td>
                    <Td className="text-right"><div className="font-semibold">{rupiah(r.jumlah)}</div><div className="text-[11px] text-slate-400">invoice {rupiah(r.jumlah)}</div></Td>
                    {/* Catatan "[AI] perlu cek manual" bisa tertinggal walau akhirnya admin yang mengonfirmasi. */}
                    <Td><MetodeTransfer oleh={r.status === "menunggu" ? null : r.status === "dikonfirmasi" && r.catatan?.startsWith("[AI]") && !/manual/i.test(r.catatan) ? "ai" : "admin"} /></Td>
                    <Td>
                      <StatusBadge status={bdkTone[r.status]} label={bdkLabel[r.status]} />
                      {r.catatan && <div className="mt-1 max-w-[180px] text-[11px] text-rose-500">{r.catatan}</div>}
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(r.createdAt)}</Td>
                    <Td className="text-right">{r.status === "menunggu" && canBdkWrite ? <PayActions id={r.id} nama={r.nama} jumlah={rupiah(r.jumlah)} /> : <span className="text-xs text-slate-300">—</span>}</Td>
                  </tr>
                );
              }
              const p = it.p;
              const short = p.amount < p.order.totalAmount;
              const isPdf = p.proofUrl?.toLowerCase().endsWith(".pdf");
              return (
                <tr key={p.id} className="hover:bg-slate-50/60">
                  <Td>
                    {p.proofUrl ? (
                      <a href={p.proofUrl} target="_blank" className="block h-14 w-12 overflow-hidden rounded-lg border border-slate-200 bg-slate-50" title="Buka bukti">
                        {isPdf ? (
                          <span className="grid h-full place-items-center text-rose-500"><FileText className="h-5 w-5" /></span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.proofUrl} alt="Bukti" className="h-full w-full object-cover" />
                        )}
                      </a>
                    ) : <span className="text-xs text-slate-400">-</span>}
                  </Td>
                  <Td>
                    <Link href={`/admin/sales/${p.orderId}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline">{p.order.orderNo}</Link>
                    <div className="mt-0.5"><span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${p.order.type === "PRODUCT" ? "bg-sky-50 text-sky-700" : "bg-violet-50 text-violet-700"}`}>{p.order.type === "PRODUCT" ? "Program" : "Tiket event"}</span> <span className="text-[11px] text-slate-400">{ORDER_TYPE_LABEL[p.order.type]}{p.order.product ? ` · ${p.order.product.code}` : p.order.ticketType ? ` · ${p.order.ticketType.event.name}` : ""}</span></div>
                    {p.order.affiliate && <div className="text-[11px] text-slate-400">via {p.order.affiliate.code}</div>}
                  </Td>
                  <Td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-slate-900">{p.order.customerName}</span>
                      {p.order.type === "TICKET_QUOTA"
                        ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 ring-1 ring-amber-200">Member</span>
                        : <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 ring-1 ring-emerald-200">{p.order.type === "PRODUCT" ? "Peserta program" : "Peserta event"}</span>}
                    </div>
                    <div className="text-xs text-slate-500">{[p.senderName, p.bankName].filter(Boolean).join(" · ") || `+${p.order.customerWhatsapp}`}</div>
                  </Td>
                  <Td className="text-right">
                    <div className={short ? "font-semibold text-rose-600" : "font-semibold"}>{rupiah(p.amount)}</div>
                    <div className="text-[11px] text-slate-400">invoice {rupiah(p.order.totalAmount)}{p.order.kodeUnik > 0 && <> + kode unik <b className="text-amber-600">{p.order.kodeUnik}</b></>}</div>
                    {short && <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-rose-500"><AlertTriangle className="h-3 w-3" /> Kurang bayar</div>}
                  </Td>
                  <Td>{p.method === "GATEWAY" ? <Badge tone="violet">{p.gatewayName ?? "Gateway"}</Badge> : <MetodeTransfer oleh={!p.verifiedByName ? null : p.verifiedByName === AI_VERIFIER ? "ai" : "admin"} admin={p.verifiedByName} />}</Td>
                  <Td>
                    <StatusBadge status={p.status} label={PAYMENT_STATUS_LABEL[p.status]} />
                    {p.rejectReason && <div className="mt-1 max-w-[180px] text-[11px] text-rose-500">{p.rejectReason}</div>}
                    {p.aiNote && <div className="mt-1 max-w-[220px] text-[11px] text-sky-700">{p.aiNote}</div>}
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(p.createdAt)}</Td>
                  <Td className="text-right">
                    {p.status === "PENDING_VERIFICATION" && canVerify ? (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {aiEnabled() && p.proofUrl && p.aiNote && <ActionButton action={recheckPaymentAction} fields={{ id: p.id }} label="Cek ulang AI" variant="secondary" />}
                        <ActionButton action={approvePaymentAction} fields={{ id: p.id }} label="Setujui" variant="success" title="Setujui pembayaran?" confirmLabel="Ya, setujui" confirm={`Setujui pembayaran ${rupiah(p.amount)} untuk ${p.order.orderNo}? Proses lanjutan (komisi/tiket) akan berjalan otomatis.`} />
                        <ActionButton action={rejectPaymentAction} fields={{ id: p.id }} label="Tolak" variant="danger" title="Tolak bukti pembayaran?" confirmLabel="Kirim penolakan" reasonPrompt="Alasan penolakan bukti pembayaran" />
                      </div>
                    ) : <span className="text-xs text-slate-300">—</span>}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pagination sp={{ ...sp, status, ...(grup ? { grup } : {}) }} total={shownTotal} basePath="/admin/payments" />
      </Card>
      )}
    </>
  );
}
