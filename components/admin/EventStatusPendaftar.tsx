import Link from "next/link";
import { BadgeCheck, ChevronRight, CircleX, Clock, MessageCircle, Ticket, Wallet } from "lucide-react";
import { approvePaymentAction, rejectPaymentAction } from "@/app/admin/payments/actions";
import { ActionButton } from "@/components/forms";
import { Pagination, PAGE_SIZE, pageOf, type SP } from "@/components/list";
import { Badge, Card, CardHeader, EmptyRow, Table, Td, Th, THead, btnClass } from "@/components/ui";
import { fmtDateTime, number, rupiah } from "@/lib/format";
import type { Pendaftar, Tahap } from "@/lib/services/event-pendaftar";
import { cn } from "@/lib/utils";

const TAHAP: Record<Tahap, { label: string; ket: string; kosong: string; waktu: string; icon: typeof Clock; warna: string; aktif: string }> = {
  "belum-bayar": { label: "Belum bayar", ket: "Sudah daftar, belum kirim bukti", kosong: "Tidak ada pendaftar yang belum bayar.", waktu: "Daftar", icon: Wallet, warna: "bg-amber-50 text-amber-600", aktif: "border-amber-400 ring-2 ring-amber-100" },
  verifikasi: { label: "Menunggu verifikasi", ket: "Bukti masuk, perlu dicek admin", kosong: "Tidak ada pembayaran yang menunggu verifikasi.", waktu: "Bukti dikirim", icon: Clock, warna: "bg-violet-50 text-violet-600", aktif: "border-violet-400 ring-2 ring-violet-100" },
  lunas: { label: "Lunas, belum jadi peserta", ket: "Sudah bayar, menunggu tiket", kosong: "Tidak ada data.", waktu: "Lunas", icon: Ticket, warna: "bg-cyan-50 text-cyan-600", aktif: "border-cyan-400 ring-2 ring-cyan-100" },
  peserta: { label: "Sudah jadi peserta", ket: "Terverifikasi dan terdaftar", kosong: "Belum ada peserta.", waktu: "Jadi peserta", icon: BadgeCheck, warna: "bg-emerald-50 text-emerald-600", aktif: "border-emerald-400 ring-2 ring-emerald-100" },
  batal: { label: "Batal", ket: "Dibatalkan, dihapus, atau di-refund", kosong: "Tidak ada pendaftaran yang batal.", waktu: "Tanggal", icon: CircleX, warna: "bg-slate-100 text-slate-500", aktif: "border-slate-400 ring-2 ring-slate-200" },
};
const URUTAN: Tahap[] = ["belum-bayar", "verifikasi", "lunas", "peserta", "batal"];

const waLink = (no: string, pesan?: string) => `https://wa.me/${no.replace(/\D/g, "").replace(/^0/, "62")}${pesan ? `?text=${encodeURIComponent(pesan)}` : ""}`;

function pesanIngatkan(p: Pendaftar, eventName: string, baseUrl: string) {
  const halo = `Halo ${p.name},\n\n`;
  if (p.lewatBatas) return `${halo}Batas waktu pembayaran pendaftaran *${eventName}* (${p.order?.orderNo}) sudah berakhir. Jika masih ingin ikut, silakan daftar ulang. Jika sudah transfer, mohon balas pesan ini dengan bukti transfernya.\n\nTerima kasih.`;
  const isi = p.label === "Bukti ditolak"
    ? `Bukti pembayaran Anda untuk *${eventName}* belum bisa kami terima${p.catatan ? ` (${p.catatan})` : ""}. Mohon kirim ulang buktinya`
    : `Pendaftaran Anda di *${eventName}* sudah kami terima, tinggal menyelesaikan pembayaran sebesar ${rupiah(p.nominal)}`;
  return `${halo}${isi} sebelum ${fmtDateTime(p.batas)} WIB melalui link berikut:\n${baseUrl}/bayar/${encodeURIComponent(p.order?.orderNo ?? "")}\n\nTerima kasih.`;
}

/** Ringkasan status pendaftar per tahap (bisa diklik) beserta tabel tahap yang dipilih. */
export function EventStatusPendaftar({ event, kapasitas, revenue, margin, data, sp, baseUrl, lihatBayar, bolehVerifikasi, bolehOrder }: {
  event: { id: number; name: string; berbayar: boolean };
  kapasitas: number | null; revenue: number; margin: number;
  data: Record<Tahap, Pendaftar[]>; sp: SP; baseUrl: string; lihatBayar: boolean; bolehVerifikasi: boolean; bolehOrder: boolean;
}) {
  const adaBayar = lihatBayar && (event.berbayar || data["belum-bayar"].length + data.verifikasi.length > 0);
  // "Lunas, belum jadi peserta" jarang terjadi, jadi hanya muncul bila ada isinya.
  const tampil = URUTAN.filter((t) => (t === "peserta" || t === "batal" ? true : t === "lunas" ? data.lunas.length > 0 : adaBayar));
  // Tanpa pilihan: buka tahap yang paling perlu ditindak.
  const pilihan = tampil.find((t) => t === sp.tampil);
  const aktif = pilihan ?? (["verifikasi", "belum-bayar"] as Tahap[]).find((t) => tampil.includes(t) && data[t].length > 0) ?? "peserta";
  const rows = data[aktif];
  const { skip, take } = pageOf(sp);
  const base = `/admin/events/${event.id}`;
  const info = TAHAP[aktif];
  const lewat = data["belum-bayar"].filter((p) => p.lewatBatas).length;
  const hadir = data.peserta.filter((p) => p.label === "Hadir").length;
  const ket = (t: Tahap) => (t === "belum-bayar" && lewat ? `${number(lewat)} lewat batas 24 jam` : t === "peserta" && hadir ? `${number(hadir)} sudah hadir` : t === "peserta" && kapasitas ? `dari kapasitas ${number(kapasitas)}` : TAHAP[t].ket);
  const denganAksi = aktif === "belum-bayar" || aktif === "verifikasi";

  return (
    <Card className="mb-5">
      <CardHeader
        title="Status pendaftar"
        subtitle="Klik salah satu tahap untuk melihat datanya."
        action={
          <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1">
            {(event.berbayar || revenue > 0) && (
              <span className="text-xs text-slate-500">
                Revenue tiket <span className="ml-1 text-base font-bold text-ink">{rupiah(revenue)}</span>
                {margin > 0 && <span className="ml-2">Margin member {rupiah(margin)}</span>}
              </span>
            )}
            <Link href={`${base}/peserta`} className="text-xs font-semibold text-brand-600">Data lengkap peserta →</Link>
          </div>
        }
      />
      <nav aria-label="Tahap pendaftar" className="flex flex-col gap-2 p-5 lg:flex-row lg:items-stretch">
        {tampil.map((t, i) => {
          const s = TAHAP[t], Icon = s.icon;
          return (
            <div key={t} className="flex min-w-0 flex-1 items-center gap-2">
              {i > 0 && (t === "batal" ? <span aria-hidden className="hidden h-10 w-px shrink-0 bg-slate-200 lg:block" /> : <ChevronRight aria-hidden className="hidden h-4 w-4 shrink-0 text-slate-300 lg:block" />)}
              <Link
                href={`${base}?tampil=${t}`} scroll={false} aria-current={t === aktif ? "true" : undefined}
                className={cn("flex h-full w-full min-w-0 items-center gap-3 rounded-md border bg-white p-3 transition", t === aktif ? s.aktif : "border-slate-200 hover:border-slate-300")}
              >
                <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", s.warna)}><Icon className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="block text-xl font-bold leading-tight text-ink">{number(data[t].length)}</span>
                  <span className="block text-xs font-semibold text-ink-700">{s.label}</span>
                  <span className="block text-[11px] text-slate-500">{ket(t)}</span>
                </span>
              </Link>
            </div>
          );
        })}
      </nav>

      <h4 className="px-5 pb-3 text-sm font-semibold text-ink">{info.label} ({number(rows.length)})</h4>
      <Table>
        <THead>
          <tr>
            <Th>Pendaftar</Th><Th>Status</Th>{lihatBayar && <Th>Pembayaran</Th>}<Th>Pembawa</Th><Th>{info.waktu}</Th>
            {aktif === "belum-bayar" && <Th>Batas bayar</Th>}
            {aktif === "verifikasi" && <Th>Bukti</Th>}
            {denganAksi && <Th>Aksi</Th>}
          </tr>
        </THead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={8} text={info.kosong} />}
          {rows.slice(skip, skip + take).map((p) => (
            <tr key={p.key}>
              <Td>
                <span className="block font-semibold text-ink">{p.name}</span>
                <a href={waLink(p.whatsapp)} target="_blank" rel="noreferrer" className="whitespace-nowrap text-xs text-brand-600 hover:underline">{p.whatsapp}</a>
              </Td>
              <Td>
                <Badge tone={p.tone} className="whitespace-nowrap">{p.label}</Badge>
                {p.catatan && <span className="mt-1 block max-w-[220px] text-xs text-slate-500">{p.catatan}</span>}
              </Td>
              {lihatBayar && (
                <Td className="whitespace-nowrap">
                  <span className="block font-semibold text-ink">{p.nominal === null ? "Tanpa pembayaran" : rupiah(p.nominal)}{p.tiket > 1 && <span className="font-normal text-slate-500"> · {number(p.tiket)} tiket</span>}</span>
                  {p.order && (bolehOrder
                    ? <Link href={`/admin/sales/${p.order.id}`} className="font-mono text-xs text-brand-600 hover:underline">{p.order.orderNo}</Link>
                    : <span className="font-mono text-xs text-slate-500">{p.order.orderNo}</span>)}
                </Td>
              )}
              <Td className="whitespace-nowrap">{p.pembawa}</Td>
              <Td className="whitespace-nowrap text-xs">{fmtDateTime(p.waktu)}</Td>
              {aktif === "belum-bayar" && <Td className={cn("whitespace-nowrap text-xs", p.lewatBatas && "text-slate-400")}>{fmtDateTime(p.batas)}</Td>}
              {aktif === "verifikasi" && (
                <Td className="text-xs">
                  {p.bukti?.url ? <a href={p.bukti.url} target="_blank" rel="noreferrer" className="whitespace-nowrap font-semibold text-brand-600 hover:underline">Lihat bukti</a> : "-"}
                  {p.bukti && (p.bukti.senderName || p.bukti.bankName) && <span className="block text-slate-500">{[p.bukti.senderName, p.bukti.bankName].filter(Boolean).join(" · ")}</span>}
                  {p.bukti?.aiNote && <span className="mt-1 block max-w-[220px] text-slate-500">{p.bukti.aiNote}</span>}
                </Td>
              )}
              {denganAksi && (
                <Td>
                  {aktif === "belum-bayar" && (
                    <a href={waLink(p.whatsapp, pesanIngatkan(p, event.name, baseUrl))} target="_blank" rel="noreferrer" className={btnClass("secondary", "sm")}><MessageCircle className="h-3.5 w-3.5" /> Ingatkan</a>
                  )}
                  {aktif === "verifikasi" && (p.bukti && bolehVerifikasi ? (
                    <div className="flex gap-2">
                      <ActionButton action={approvePaymentAction} fields={{ id: p.bukti.id }} label="Setujui" variant="success" title="Setujui pembayaran?" confirmLabel="Ya, setujui" confirm={`Setujui pembayaran ${rupiah(p.bukti.amount)} untuk ${p.order?.orderNo}?`} />
                      <ActionButton action={rejectPaymentAction} fields={{ id: p.bukti.id }} label="Tolak" variant="danger" title="Tolak bukti pembayaran?" confirmLabel="Kirim penolakan" reasonPrompt="Alasan penolakan bukti pembayaran" />
                    </div>
                  ) : "-")}
                </Td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      {rows.length > PAGE_SIZE && <Pagination sp={{ ...sp, tampil: aktif }} total={rows.length} basePath={base} />}
    </Card>
  );
}
