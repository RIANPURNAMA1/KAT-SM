import Link from "next/link";
import { Route } from "lucide-react";
import { number } from "@/lib/format";
import { Card, CardHeader, EmptyRow, Table, Td, Th, THead } from "@/components/ui";
import { FUNNEL_LANGKAH, type AdminFunnelRow, type FunnelAngka } from "@/lib/services/funnel";

const pct = (a: number, b: number) => (b > 0 ? `${Math.min(100, Math.round((a / b) * 100))}%` : "-");

/**
 * Funnel link member BDK untuk admin: total semua member + tabel per member.
 * Klik s.d. mulai isi = orang berbeda; kirim & bayar = jumlah pendaftar (kode ref member).
 */
export function FunnelSection({ data, periodLabel, lewat90 }: { data: { total: FunnelAngka; rows: AdminFunnelRow[] } | null; periodLabel: string; lewat90: boolean }) {
  if (!data) {
    return (
      <Card className="mb-5">
        <CardHeader title="Funnel Link Member (BDK)" subtitle="Database BDK belum terhubung (BDK_DATABASE_URL)." />
      </Card>
    );
  }
  const { total, rows } = data;
  const max = Math.max(1, ...FUNNEL_LANGKAH.map((l) => total[l.key]));
  return (
    <Card className="mb-5">
      <CardHeader
        title="Funnel Link Member (BDK)"
        subtitle={`${periodLabel} · dari klik link sampai bayar${lewat90 ? " · tahap Lihat LP s.d. Mulai isi hanya tersimpan 90 hari terakhir" : ""}`}
      />
      <div className="grid grid-cols-2 gap-2.5 p-5 sm:grid-cols-4 lg:grid-cols-7">
        {FUNNEL_LANGKAH.map((l, i) => {
          const v = total[l.key];
          const prev = i > 0 ? total[FUNNEL_LANGKAH[i - 1].key] : null;
          return (
            <div key={l.key} className="rounded-lg border border-slate-200/70 bg-slate-50/60 p-3" title={l.hint}>
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <span className="grid h-4 w-4 place-items-center rounded-full bg-brand-500/10 text-[9px] font-bold text-brand-600">{i + 1}</span>
                <span className="truncate">{l.label}</span>
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">{number(v)}</p>
              <div className="mt-2 h-1.5 rounded-full bg-slate-200/70">
                <div className={`h-1.5 rounded-full ${i >= 5 ? "bg-emerald-500" : "bg-brand-500"}`} style={{ width: `${v > 0 ? Math.max(3, (v / max) * 100) : 0}%` }} />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">{prev !== null ? `${pct(v, prev)} dari tahap ${i}` : "Titik awal"}</p>
            </div>
          );
        })}
      </div>
      <Table>
        <THead>
          <tr>
            <Th>Member</Th>
            {FUNNEL_LANGKAH.map((l) => <Th key={l.key} className="whitespace-nowrap text-right">{l.label}</Th>)}
            <Th className="whitespace-nowrap text-right">Klik → Bayar</Th>
          </tr>
        </THead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={FUNNEL_LANGKAH.length + 2} text="Belum ada aktivitas link BDK pada periode ini." />}
          {rows.map((r) => (
            <tr key={r.code} className="hover:bg-slate-50/60">
              <Td>
                {r.affiliateId ? (
                  <Link href={`/admin/affiliates/${r.affiliateId}`} className="font-semibold text-slate-900 hover:text-brand-600">{r.name}</Link>
                ) : (
                  <span className="font-semibold text-slate-500">{r.name}</span>
                )}
                <span className="block font-mono text-[11px] text-slate-400">{r.code}</span>
              </Td>
              {FUNNEL_LANGKAH.map((l) => <Td key={l.key} className="text-right tabular-nums">{number(r[l.key])}</Td>)}
              <Td className="text-right font-semibold">{pct(r.bayar, r.klik)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="flex items-center gap-1.5 px-5 pb-4 pt-3 text-[11px] text-slate-400">
        <Route className="h-3.5 w-3.5" /> Klik s.d. Mulai isi dihitung per orang; Kirim form dan Bayar per pendaftar dengan kode ref member. Data tahap di situs BDK dihapus otomatis setelah 90 hari.
      </p>
    </Card>
  );
}
