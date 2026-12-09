import Link from "next/link";
import { CheckCircle2, CreditCard, Eye, Search, X, XCircle } from "lucide-react";
import { can, requirePage } from "@/lib/auth";
import { bdkApi, bdkApiConfigured } from "@/lib/bdk-api";
import { PayActions } from "./PayActions";
import { fmtDateTime } from "@/lib/format";
import { bdkAiQueue, bdkBuktiUrl, bdkPayList, bdkPayStats } from "@/lib/bdk";
import { Card, EmptyRow, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { Pagination, Tabs, pageOf, sp1, type SP } from "@/components/list";
import { BdkError, bdkNotReady, WA } from "../shared";
import { AiQueueButton, ReloadButton } from "./AiQueue";

const TONE = { menunggu: "PENDING", dikonfirmasi: "PAID", ditolak: "FAILED" } as const;
const LABEL = { menunggu: "Menunggu", dikonfirmasi: "Dikonfirmasi", ditolak: "Ditolak" } as const;
const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);
const SUB = "Periksa bukti transfer peserta, lalu konfirmasi atau tolak. Peserta mendapat email setelah disetujui.";
const FILTERS = ["menunggu", "dikonfirmasi", "ditolak"] as const;

/** Antrian AI sungguhan dari BDK (memori server BDK); jika API tak tersedia, turunan dari database. */
async function liveAiQueue() {
  if (bdkApiConfigured()) {
    const r = await bdkApi<{ antrian: { id: number; nama: string; jumlah: number; state: string; sejak: number }[]; riwayat: { id: number; nama: string; jumlah: number; hasil: string; catatan: string; selesai: number }[] }>("GET", "/pembayaran/antrian-ai");
    if (r.ok) {
      return {
        antrian: r.data.antrian.map((a) => ({ id: a.id, nama: a.nama, jumlah: a.jumlah, sejak: a.sejak, perluCek: false })),
        riwayat: r.data.riwayat.map((h) => ({ id: h.id, nama: h.nama, jumlah: h.jumlah, hasil: (h.hasil === "disetujui" ? "disetujui" : "manual") as "disetujui" | "manual", catatan: h.catatan, selesai: h.selesai })),
      };
    }
  }
  return bdkAiQueue();
}

/** Tampilan pembayaran BDK. `basePath`/`extra` memungkinkan dipakai di halaman lain (mis. /admin/payments?grup=program). */
export async function BdkPayView({ sp, basePath = "/admin/bdk/pembayaran", extra = {}, embedded = false }: { sp: SP; basePath?: string; extra?: Record<string, string>; embedded?: boolean }) {
  const admin = await requirePage("lead");
  const canWrite = can(admin, "lead", "update") && bdkApiConfigured();
  const off = bdkNotReady("Pembayaran Konsultasi Online", SUB);
  if (off) return off;
  const { skip, take } = pageOf(sp);
  const status = (FILTERS as readonly string[]).includes(sp1(sp, "status")) ? sp1(sp, "status") : "";
  const q = sp1(sp, "q").trim();
  let d;
  try {
    const [stats, list, ai] = await Promise.all([bdkPayStats(), bdkPayList({ status, search: q, skip, take }), liveAiQueue()]);
    d = { stats, list, ai };
  } catch (e) { console.error("[bdk]", e); return <BdkError title="Pembayaran Konsultasi Online" />; }
  const { stats, list, ai } = d;
  const aiBusy = new Map(ai.antrian.map((a) => [a.id, a]));

  const href = (s: string) => { const u = new URLSearchParams(extra); if (s) u.set("status", s); if (q) u.set("q", q); const t = u.toString(); return `${basePath}${t ? `?${t}` : ""}`; };
  const tabs = [
    { key: "", label: "Semua pembayaran", count: stats.total },
    { key: "menunggu", label: "Menunggu", count: stats.menunggu },
    { key: "dikonfirmasi", label: "Dikonfirmasi", count: stats.dikonfirmasi },
    { key: "ditolak", label: "Ditolak", count: stats.ditolak },
  ].map((t) => ({ ...t, href: href(t.key) }));

  return (
    <>
      {embedded ? <div className="mb-3 flex justify-end"><AiQueueButton data={ai} /></div> : (
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-ink-700"><CreditCard className="h-5 w-5" strokeWidth={1.8} /></span>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-ink md:text-xl">Pembayaran Konsultasi Online</h1>
          <p className="mt-1 text-sm leading-6 text-ink-500">{SUB}</p>
        </div>
        <AiQueueButton data={ai} />
      </div>
      )}

      <Card className="overflow-hidden">
        <Tabs items={tabs.map((t) => ({ href: t.href, label: t.label, key: t.key, count: t.count }))} active={status} />

        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <form method="get" action={basePath} className="flex h-11 w-full items-center gap-2 rounded-full border border-slate-200 bg-white pl-4 pr-1.5 sm:max-w-sm">
            {status && <input type="hidden" name="status" value={status} />}
            {Object.entries(extra).map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />)}
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input name="q" defaultValue={q} placeholder="Cari nama, email, atau pengirim..." className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-slate-400" />
            {q && <Link href={href(status)} aria-label="Hapus pencarian" className="grid h-7 w-7 place-items-center rounded-full text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></Link>}
            <button type="submit" aria-label="Cari" className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-ink-700 hover:bg-slate-200"><Search className="h-4 w-4" /></button>
          </form>
          <ReloadButton />
        </div>

        <Table>
          <THead>
            <tr>
              <Th>#</Th><Th>Nama</Th><Th>WhatsApp</Th><Th>Email</Th><Th>Jumlah</Th><Th>Metode</Th><Th>Nama Pengirim</Th><Th>Waktu Kirim</Th>
              <Th>Diverifikasi</Th><Th>Status</Th><Th>Akses Member</Th><Th>Catatan Admin</Th><Th className="text-right">Aksi</Th>
            </tr>
          </THead>
          <tbody>
            {list.rows.length === 0 && <EmptyRow colSpan={13} text="Belum ada pembayaran. Data baru akan muncul setelah peserta mengirim bukti." />}
            {list.rows.map((r, i) => {
              const sedangAi = r.status === "menunggu" ? aiBusy.get(r.id) : undefined;
              const tone = r.status === "dikonfirmasi" ? "text-emerald-600" : r.status === "menunggu" ? "text-amber-600" : "text-red-600";
              return (
                <tr key={r.id}>
                  <Td className="text-slate-400">{skip + i + 1}</Td>
                  <Td className="max-w-[170px] truncate font-medium text-slate-900" ><span title={r.nama}>{r.nama}</span></Td>
                  <Td className="whitespace-nowrap">{WA(r.whatsapp) ? <a href={WA(r.whatsapp)} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">{r.whatsapp}</a> : r.whatsapp}</Td>
                  <Td className="max-w-[210px] truncate"><span title={r.email}>{r.email}</span></Td>
                  <Td className="whitespace-nowrap font-semibold text-brand-600">{rp(r.jumlah)}</Td>
                  <Td className="whitespace-nowrap">Transfer · {r.channel}</Td>
                  <Td className="max-w-[150px] truncate"><span title={r.pengirim}>{r.pengirim}</span></Td>
                  <Td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</Td>
                  <Td className="whitespace-nowrap">{r.verifiedAt ? fmtDateTime(r.verifiedAt) : <span className="text-slate-400">-</span>}</Td>
                  <Td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <StatusBadge status={TONE[r.status]} label={LABEL[r.status]} />
                      {sedangAi && <span className="inline-flex items-center rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200">{sedangAi.perluCek ? "Dicek AI" : "Antri AI"}</span>}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ${r.aksesAktif ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200"}`}>
                      {r.aksesAktif ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}{r.aksesAktif ? "Aktif" : "Terkunci"}
                    </span>
                  </Td>
                  <Td className="max-w-[260px]">{r.catatan ? <span title={r.catatan} className={`line-clamp-2 text-xs ${tone}`}>{r.catatan}</span> : <span className="text-slate-400">-</span>}</Td>
                  <Td className="whitespace-nowrap text-right">
                    {r.status === "menunggu" && canWrite && <PayActions id={r.id} nama={r.nama} jumlah={rp(r.jumlah)} />}
                    <a href={bdkBuktiUrl(r.bukti)} target="_blank" rel="noopener noreferrer" title="Lihat bukti" aria-label="Lihat bukti" className="inline-grid h-8 w-8 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-brand-600"><Eye className="h-4 w-4" /></a>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>{list.rows.length === 0 ? "0 pembayaran" : `Menampilkan ${list.rows.length} pembayaran`}</span>
          <span>Total terfilter: {list.total}</span>
        </div>
        <Pagination sp={{ ...sp, ...extra }} total={list.total} basePath={basePath} />
      </Card>
    </>
  );
}
