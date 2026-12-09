"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { verifikasiPembayaran } from "../actions";

/** Tombol Konfirmasi / Tolak untuk satu pembayaran berstatus menunggu. */
export function PayActions({ id, nama, jumlah }: { id: number; nama: string; jumlah: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "dikonfirmasi" | "ditolak">(null);
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const kirim = () => {
    if (!mode) return;
    setError("");
    start(async () => {
      const r = await verifikasiPembayaran(id, mode, catatan);
      if (!r.ok) { setError(r.error ?? "Gagal."); return; }
      setMode(null); setCatatan(""); router.refresh();
    });
  };

  return (
    <>
      <span className="inline-flex items-center gap-1">
        <button type="button" onClick={() => setMode("dikonfirmasi")} title="Konfirmasi" aria-label="Konfirmasi" className="inline-grid h-8 w-8 place-items-center rounded-full text-emerald-600 transition hover:bg-emerald-50"><Check className="h-4 w-4" /></button>
        <button type="button" onClick={() => setMode("ditolak")} title="Tolak" aria-label="Tolak" className="inline-grid h-8 w-8 place-items-center rounded-full text-red-500 transition hover:bg-red-50"><X className="h-4 w-4" /></button>
      </span>
      {mode && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4 text-left" onClick={(e) => e.target === e.currentTarget && !pending && setMode(null)}>
          <div className="w-full max-w-md rounded-md bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-ink">{mode === "dikonfirmasi" ? "Konfirmasi pembayaran?" : "Tolak pembayaran?"}</h3>
            <p className="mt-1 text-sm text-ink-500">{nama} · {jumlah}</p>
            {mode === "dikonfirmasi" ? (
              <p className="mt-3 text-sm text-ink-700">Akses member peserta akan diaktifkan dan email konfirmasi dikirim.</p>
            ) : (
              <label className="mt-3 block text-sm font-medium text-ink">Alasan penolakan
                <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={3} maxLength={500} placeholder="Mis. bukti transfer tidak terbaca" className="mt-1 w-full rounded-md border border-slate-200 p-2.5 text-sm outline-none focus:border-brand-500" />
              </label>
            )}
            {error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" disabled={pending} onClick={() => setMode(null)} className="h-9 rounded-full border border-slate-200 px-4 text-sm font-medium text-ink-700 hover:bg-slate-50">Batal</button>
              <button type="button" disabled={pending} onClick={kirim} className={`h-9 rounded-full px-4 text-sm font-semibold text-white disabled:opacity-60 ${mode === "dikonfirmasi" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"}`}>
                {pending ? "Memproses..." : mode === "dikonfirmasi" ? "Konfirmasi" : "Tolak"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
