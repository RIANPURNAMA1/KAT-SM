"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, RefreshCw, X } from "lucide-react";

const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);
const lalu = (ms: number) => {
  const d = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (d < 60) return `${d} dtk`;
  if (d < 3600) return `${Math.floor(d / 60)} mnt`;
  if (d < 86400) return `${Math.floor(d / 3600)} jam`;
  return `${Math.floor(d / 86400)} hari`;
};

export interface AiData {
  antrian: { id: number; nama: string; jumlah: number; sejak: number; perluCek: boolean }[];
  riwayat: { id: number; nama: string; jumlah: number; hasil: "disetujui" | "manual"; catatan: string; selesai: number }[];
}

/** Tombol "Antrian AI" + jendela antrean. Data dari database BDK; "Muat ulang" menyegarkan halaman. */
export function AiQueueButton({ data }: { data: AiData }) {
  const [open, setOpen] = useState(false);
  const n = data.antrian.length;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="ml-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 text-sm font-medium text-ink-700 transition hover:border-slate-300">
        <Bot className="h-4 w-4 text-brand-600" /> Antrian AI
        {n > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{n}</span>}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/60 p-4" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="w-full max-w-lg rounded-md bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand-600"><Bot className="h-5 w-5" /></span>
                <div>
                  <h3 className="text-sm font-bold text-ink">Antrian verifikasi AI</h3>
                  <p className="text-[11px] text-ink-500">Dibaca dari database BDK. Muat ulang halaman untuk data terbaru.</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
              <section>
                <h4 className="text-xs font-bold uppercase tracking-wide text-ink-500">Menunggu verifikasi</h4>
                {data.antrian.length === 0 ? (
                  <p className="mt-2 rounded-md bg-slate-50 px-4 py-3 text-sm text-ink-500">Tidak ada bukti dalam antrian.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {data.antrian.map((a, i) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 rounded-md px-4 py-3 ring-1 ring-slate-200">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{a.nama}</p>
                          <p className="text-xs text-ink-500">{rp(a.jumlah)} · antrian ke-{i + 1}, menunggu {lalu(a.sejak)}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${a.perluCek ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{a.perluCek ? "Perlu cek manual" : "Antri"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section>
                <h4 className="text-xs font-bold uppercase tracking-wide text-ink-500">Hasil terbaru</h4>
                {data.riwayat.length === 0 ? (
                  <p className="mt-2 rounded-md bg-slate-50 px-4 py-3 text-sm text-ink-500">Belum ada hasil verifikasi AI.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {data.riwayat.map((r) => (
                      <li key={`${r.id}-${r.selesai}`} className="flex items-start justify-between gap-3 rounded-md px-4 py-3 ring-1 ring-slate-200">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{r.nama}</p>
                          <p className="text-xs text-ink-500">{rp(r.jumlah)} · {lalu(r.selesai)} lalu</p>
                          <p className="mt-0.5 text-xs text-ink-700">{r.catatan}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${r.hasil === "disetujui" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{r.hasil === "disetujui" ? "Dikonfirmasi AI" : "Perlu cek manual"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function ReloadButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button" disabled={busy}
      onClick={() => { setBusy(true); router.refresh(); setTimeout(() => setBusy(false), 700); }}
      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 text-sm font-medium text-ink-700 transition hover:border-slate-300 disabled:opacity-60"
    >
      <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} /> Muat ulang
    </button>
  );
}
