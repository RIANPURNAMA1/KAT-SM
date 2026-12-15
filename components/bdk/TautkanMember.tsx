"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Loader2, RefreshCw } from "lucide-react";

/** Admin: lihat / tautkan member KAT SM (pemilik link referral) untuk pendaftar ini. */
export default function TautkanMember({ id, katsmRef }: { id: number; katsmRef: string | null }) {
  const router = useRouter();
  const [kode, setKode] = useState("");
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);

  async function kirim(ref?: string) {
    setLoading(true);
    setPesan(null);
    try {
      const res = await fetch(`/api/bdk/admin/pendaftaran/${id}/katsm`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(ref ? { ref } : {}),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Gagal menautkan.");
      setPesan({ ok: true, teks: `Terkirim ke KAT SM${json?.lunas ? " (termasuk pembayaran)" : ""}.` });
      setKode("");
      router.refresh();
      if (ref) window.location.reload();
    } catch (e) {
      setPesan({ ok: false, teks: e instanceof Error ? e.message : "Gagal menautkan." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-white/80 bg-white/85 shadow-card px-4 py-3 text-sm">
      <span className="inline-flex items-center gap-2 font-semibold text-slate-800"><Link2 className="h-4 w-4 text-brand-600" /> Member KAT SM</span>
      {katsmRef ? (
        <>
          <code className="rounded bg-sky-50 px-2 py-1 font-mono font-semibold text-brand-600">{katsmRef}</code>
          <button onClick={() => kirim()} disabled={loading} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Kirim ulang ke KAT SM
          </button>
        </>
      ) : (
        <>
          <span className="text-xs text-slate-500">Belum tertaut (daftar tanpa link member).</span>
          <input value={kode} onChange={(e) => setKode(e.target.value.toUpperCase())} placeholder="Kode member, mis. DSS0012" maxLength={20} className="h-8 w-48 rounded-md border border-slate-300 px-2.5 font-mono text-xs focus:border-brand-500 focus:outline-none" />
          <button onClick={() => kode && confirm(`Tautkan pendaftar ini ke member ${kode}? Tidak bisa diganti setelah terkirim.`) && kirim(kode)} disabled={loading || !kode} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Tautkan
          </button>
        </>
      )}
      {pesan && <span className={pesan.ok ? "text-emerald-700" : "text-red-600"}>{pesan.teks}</span>}
    </div>
  );
}
