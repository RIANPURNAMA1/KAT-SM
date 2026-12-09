import { CheckCircle2, Clock, Eye, PlayCircle } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { fmtDateTime, number } from "@/lib/format";
import { bdkVideoList, bdkVideoStats } from "@/lib/bdk";
import { Card, EmptyRow, PageHeader, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, sp1, type SP } from "@/components/list";
import { BdkError, bdkNotReady, WA } from "../shared";

export const metadata = { title: "Video & Tracking · Bisnis di Korea" };
export const dynamic = "force-dynamic";

const SUB = "Progres menonton video peserta yang sudah aktif (hanya lihat). Muat ulang halaman untuk data terbaru.";

export default async function BdkVideo({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("lead");
  const off = bdkNotReady("Video & Tracking", SUB);
  if (off) return off;
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  let d;
  try { d = { stats: await bdkVideoStats(), list: await bdkVideoList({ status: sp1(sp, "status"), search: sp1(sp, "q"), skip, take }) }; }
  catch (e) { console.error("[bdk]", e); return <BdkError title="Video & Tracking" />; }
  const { stats, list } = d;

  return (
    <>
      <PageHeader title="Video & Tracking" subtitle={SUB} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sedang menonton" value={number(stats.menonton)} tone="cyan" icon={<Eye className="h-5 w-5" />} />
        <StatCard label="Belum selesai" value={number(stats.proses)} tone="amber" icon={<PlayCircle className="h-5 w-5" />} />
        <StatCard label="Belum mulai" value={number(stats.belum)} tone="blue" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="Selesai" value={number(stats.selesai)} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} />
      </div>
      <Card>
        <FilterBar sp={sp} placeholder="Cari nama / email / WhatsApp...">
          <FilterSelect name="status" sp={sp} all="Semua" options={[["menonton", "Sedang menonton"], ["proses", "Belum selesai"], ["belum", "Belum mulai"], ["selesai", "Selesai"]]} />
        </FilterBar>
        <Table>
          <THead><tr><Th>Peserta</Th><Th>Progres</Th><Th>Status</Th><Th>Mulai</Th><Th>Terakhir</Th><Th>Selesai</Th></tr></THead>
          <tbody>
            {list.rows.length === 0 && <EmptyRow colSpan={6} text="Tidak ada data." />}
            {list.rows.map((r) => {
              const st = r.selesaiAt ? "selesai" : r.mulaiAt ? "proses" : "belum";
              return (
                <tr key={r.id}>
                  <Td><span className="block font-semibold text-slate-900">{r.nama}</span><a href={WA(r.whatsapp)} target="_blank" rel="noopener noreferrer" className="block text-xs text-slate-400 hover:text-brand-600">{r.whatsapp} · {r.email}</a></Td>
                  <Td className="min-w-[140px]">
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, r.persen)}%` }} /></div>
                    <span className="mt-1 block text-[11px] text-slate-500">{r.persen}%</span>
                  </Td>
                  <Td><StatusBadge status={st === "selesai" ? "DONE" : st === "proses" ? "PENDING" : "DRAFT"} label={st === "selesai" ? "Selesai" : st === "proses" ? "Belum selesai" : "Belum mulai"} /></Td>
                  <Td className="whitespace-nowrap text-xs">{r.mulaiAt ? fmtDateTime(r.mulaiAt) : "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.terakhirAt ? fmtDateTime(r.terakhirAt) : "-"}</Td>
                  <Td className="whitespace-nowrap text-xs">{r.selesaiAt ? fmtDateTime(r.selesaiAt) : "-"}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pagination sp={sp} total={list.total} basePath="/admin/bdk/video" />
      </Card>
    </>
  );
}
