import { ArrowDownLeft, ArrowUpRight, ExternalLink, Landmark, Scale } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { bdkKeuRingkasan, bdkKeuTransaksi, bdkPublicUrl, bdkTabelBelumAda } from "@/lib/bdk";
import { rupiah } from "@/lib/format";
import { resolvePeriod } from "@/lib/period";
import { PeriodFilter } from "@/components/PeriodFilter";
import { Alert, Badge, Card, CardHeader, EmptyRow, PageHeader, StatCard, Table, Td, Th, THead, btnClass } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, sp1, type SP } from "@/components/list";
import { BdkError, bdkNotReady } from "../shared";

export const metadata = { title: "Keuangan · Bisnis di Korea" };
export const dynamic = "force-dynamic";

const PATH = "/admin/bdk/keuangan";
const JUDUL = "Keuangan";
const SUB = "Data langsung dari admin BDK. Halaman ini hanya untuk melihat; pencatatan dilakukan di BDK.";
const SUMBER: Record<string, string> = { pembayaran: "Otomatis dari Pembayaran", ai: "Draf Asisten AI" };

/** Kolom `tanggal` di BDK berupa teks YYYY-MM-DD (WIB). */
const wib = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
const tgl = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString("id-ID", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const angka = (v: string) => (/^\d{1,9}$/.test(v) ? Number(v) : 0);

export default async function BdkKeuangan({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("bdk_finance");
  const off = bdkNotReady(JUDUL, SUB);
  if (off) return off;

  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") });
  const dari = wib(period.from);
  const sampai = wib(new Date(period.to.getTime() - 1));
  let d;
  try {
    const [r, t] = await Promise.all([
      bdkKeuRingkasan(dari, sampai),
      bdkKeuTransaksi(
        { dari, sampai, jenis: sp1(sp, "jenis"), kategori: angka(sp1(sp, "kategori")), rekening: angka(sp1(sp, "rekening")), status: sp1(sp, "status"), search: sp1(sp, "q").trim().slice(0, 100) },
        skip, take,
      ),
    ]);
    d = { r, t };
  } catch (e) {
    if (bdkTabelBelumAda(e))
      return (
        <>
          <PageHeader title={JUDUL} subtitle={SUB} />
          <Alert tone="amber">Fitur Keuangan belum terpasang di BDK. Perbarui BDK dan jalankan migrasi databasenya, lalu muat ulang halaman ini.</Alert>
        </>
      );
    console.error("[bdk]", e);
    return <BdkError title={JUDUL} />;
  }
  const { r, t } = d;

  return (
    <>
      <PageHeader
        title={JUDUL}
        subtitle={SUB}
        actions={
          <>
            <PeriodFilter label={period.label} />
            <a href={`${bdkPublicUrl()}/admin/keuangan`} target="_blank" rel="noopener noreferrer" className={btnClass("secondary")}>
              <ExternalLink className="h-4 w-4" /> Kelola di BDK
            </a>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Uang masuk" value={rupiah(r.masuk)} hint={period.label} icon={<ArrowDownLeft className="h-5 w-5" />} tone="green" />
        <StatCard label="Uang keluar" value={rupiah(r.keluar)} hint={period.label} icon={<ArrowUpRight className="h-5 w-5" />} tone="red" />
        <StatCard label={r.laba < 0 ? "Rugi" : "Laba"} value={rupiah(r.laba)} hint={`${r.jumlah} transaksi`} icon={<Scale className="h-5 w-5" />} />
        <StatCard label="Saldo saat ini" value={rupiah(r.saldo)} hint="Semua rekening & kas, tidak ikut periode" icon={<Landmark className="h-5 w-5" />} tone="violet" />
      </div>

      <div className="mb-5 grid gap-3 lg:grid-cols-2">
        <Card className="overflow-hidden pb-2">
          <CardHeader title="Per kategori" subtitle={period.label} />
          <ul className="divide-y divide-slate-100 px-5 pt-2 text-sm">
            {r.kategori.length === 0 && <li className="py-8 text-center text-slate-400">Belum ada transaksi pada periode ini.</li>}
            {r.kategori.map((k) => (
              <li key={`${k.id}-${k.jenis}`} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-ink-700" title={k.nama}>{k.nama}</span>
                <Badge tone={k.jenis === "masuk" ? "green" : "red"}>{k.jenis === "masuk" ? "Masuk" : "Keluar"}</Badge>
                <span className="shrink-0 font-semibold tabular-nums text-ink">{rupiah(k.total)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="overflow-hidden pb-2">
          <CardHeader title="Rekening & kas" subtitle="Saldo saat ini" />
          <ul className="divide-y divide-slate-100 px-5 pt-2 text-sm">
            {r.rekening.map((k) => (
              <li key={k.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-ink-700" title={k.nama}>{k.nama}</span>
                {!k.aktif && <Badge>Nonaktif</Badge>}
                <span className="shrink-0 font-semibold tabular-nums text-ink">{rupiah(k.saldo)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Transaksi" subtitle={`${period.label} · masuk ${rupiah(t.masuk)} · keluar ${rupiah(t.keluar)}`} />
        <FilterBar sp={sp} placeholder="Cari keterangan atau nama...">
          {["period", "from", "to"].map((k) => sp1(sp, k) && <input key={k} type="hidden" name={k} value={sp1(sp, k)} />)}
          <FilterSelect name="jenis" sp={sp} all="Masuk & keluar" options={[["masuk", "Uang masuk"], ["keluar", "Uang keluar"]]} />
          <FilterSelect name="kategori" sp={sp} all="Semua kategori" options={r.semuaKategori.map((k) => [String(k.id), k.nama])} />
          <FilterSelect name="rekening" sp={sp} all="Semua rekening" options={r.rekening.map((k) => [String(k.id), k.nama])} />
          <FilterSelect name="status" sp={sp} all="Transaksi aktif" options={[["batal", "Dibatalkan"], ["semua", "Aktif & dibatalkan"]]} />
        </FilterBar>
        <Table>
          <THead>
            <tr><Th>Tanggal</Th><Th>Keterangan</Th><Th>Kategori</Th><Th>Rekening / kas</Th><Th>Dicatat oleh</Th><Th className="text-right">Jumlah</Th></tr>
          </THead>
          <tbody>
            {t.rows.length === 0 && <EmptyRow colSpan={6} text="Tidak ada transaksi yang cocok." />}
            {t.rows.map((x) => {
              const batal = x.status === "batal";
              return (
                <tr key={x.id}>
                  <Td className="whitespace-nowrap">{tgl(x.tanggal)}</Td>
                  <Td className="max-w-[360px]">
                    <p className={`break-words font-medium text-slate-900 ${batal ? "line-through opacity-60" : ""}`}>{x.keterangan}</p>
                    {x.pihak && <p className="mt-0.5 break-words text-xs text-slate-500">{x.pihak}</p>}
                    {SUMBER[x.sumber] && <p className="mt-0.5 text-xs text-slate-400">{SUMBER[x.sumber]}</p>}
                    {batal && <p className="mt-1 break-words text-xs text-rose-600">Dibatalkan: {x.alasanBatal || "-"}</p>}
                  </Td>
                  <Td>{x.kategori}</Td>
                  <Td>{x.rekening}</Td>
                  <Td>{x.dibuatOleh || "-"}</Td>
                  <Td className={`whitespace-nowrap text-right font-semibold tabular-nums ${batal ? "text-slate-400 line-through" : x.jenis === "masuk" ? "text-emerald-600" : "text-rose-600"}`}>
                    {x.jenis === "masuk" ? "+" : "−"}{rupiah(x.jumlah)}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pagination sp={sp} total={t.total} basePath={PATH} />
      </Card>
    </>
  );
}
