"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Lock, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import {
  STATUS_PESERTA,
  HEX_RE,
  WARNA_STATUS,
  gayaWarna,
  kunciKustom,
  type StatusInfo,
  type StatusKustom,
  type StatusPesertaKey,
} from "@/lib/bdk-ui/status-peserta";

/** Ambil kategori status kustom sekali per halaman (dibagi antar komponen). */
let cache: Promise<StatusKustom[]> | null = null;
export function muatStatusKustom(paksa = false): Promise<StatusKustom[]> {
  if (!cache || paksa) {
    cache = fetch("/api/bdk/admin/status-peserta", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => (j?.success ? (j.data as StatusKustom[]) : []))
      .catch(() => []);
  }
  return cache;
}

export function useStatusKustom() {
  const [list, setList] = useState<StatusKustom[]>([]);
  useEffect(() => {
    let off = false;
    const muat = (paksa = false) => muatStatusKustom(paksa).then((l) => !off && setList(l));
    muat();
    const onUbah = () => muat();
    window.addEventListener("status-kustom-berubah", onUbah);
    return () => {
      off = true;
      window.removeEventListener("status-kustom-berubah", onUbah);
    };
  }, []);
  return list;
}

const BAWAAN = Object.entries(STATUS_PESERTA) as [StatusPesertaKey, { label: string; tone: string }][];

/**
 * Badge status peserta yang bisa diubah manual (dropdown).
 * "Otomatis" = ikut perhitungan sistem; pilihan lain menimpa status otomatis.
 */
export function PilihStatusPeserta({
  id,
  info,
  onUbah,
  besar,
}: {
  id: number;
  info: StatusInfo;
  onUbah?: (statusManual: string | null) => void;
  besar?: boolean;
}) {
  const kustom = useStatusKustom();
  const [busy, setBusy] = useState(false);

  async function ubah(v: string) {
    if (v === (info.manual ? info.key : "")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/bdk/admin/pendaftaran/${id}/status-peserta`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: v }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.success) throw new Error(j?.error || "Gagal mengubah status.");
      onUbah?.(v || null);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal mengubah status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="relative inline-flex items-center gap-1">
      <span
        className={`pointer-events-none inline-flex items-center gap-1 rounded-full font-semibold ${besar ? "px-3 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]"} ${info.tone}`}
        style={info.style}
      >
        {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
        {info.label}
        {info.manual && <span className="rounded bg-black/10 px-1 text-[9px] font-bold uppercase">Manual</span>}
        <span aria-hidden className="opacity-60">▾</span>
      </span>
      <select
        aria-label="Ubah status peserta"
        title={info.manual ? `Diatur manual (otomatis: ${STATUS_PESERTA[info.otomatis].label})` : "Status otomatis — klik untuk atur manual"}
        value={info.manual ? info.key : ""}
        disabled={busy}
        onChange={(e) => ubah(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="">Otomatis ({STATUS_PESERTA[info.otomatis].label})</option>
        <optgroup label="Status bawaan">
          {BAWAAN.map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </optgroup>
        {kustom.length > 0 && (
          <optgroup label="Status tambahan">
            {kustom.map((k) => <option key={k.id} value={kunciKustom(k.id)}>{k.label}</option>)}
          </optgroup>
        )}
      </select>
    </span>
  );
}

/** Tombol + modal kelola kategori status peserta. Status bawaan terkunci; status tambahan bisa diubah/dihapus. */
export function KelolaStatusPeserta({ onBerubah }: { onBerubah?: () => void }) {
  const [buka, setBuka] = useState(false);
  const [list, setList] = useState<StatusKustom[]>([]);
  const [label, setLabel] = useState("");
  const [warna, setWarna] = useState("biru");
  const [edit, setEdit] = useState<{ id: number; label: string; warna: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const muat = () => muatStatusKustom(true).then(setList);
  useEffect(() => {
    if (buka) muat();
  }, [buka]);

  async function kirim(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.success) throw new Error(j?.error || "Gagal menyimpan.");
      await muat();
      window.dispatchEvent(new Event("status-kustom-berubah"));
      onBerubah?.();
      return j;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  const pilihWarna = (nilai: string, set: (w: string) => void, contoh: string) => <PilihWarna nilai={nilai} set={set} contoh={contoh} />;

  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
      >
        <Tags className="h-4 w-4" /> Kelola status peserta
      </button>

      {buka && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Kelola status peserta"
          onClick={(e) => e.target === e.currentTarget && setBuka(false)}
        >
          <div className="relative my-4 w-full max-w-lg rounded-md bg-white p-5 shadow-2xl">
            <button type="button" onClick={() => setBuka(false)} aria-label="Tutup" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100">
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-base font-bold text-slate-900">Kelola status peserta</h2>
            <p className="mt-1 text-xs text-slate-500">
              Status otomatis dihitung sistem dan terkunci. Tambahkan status lain untuk dipilih manual di kolom Status Peserta.
            </p>

            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">Status otomatis (terkunci)</h3>
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {BAWAAN.map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${v.tone}`}>{v.label}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400"><Lock className="h-3.5 w-3.5" /> Otomatis</span>
                </li>
              ))}
            </ul>

            <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-400">Status tambahan</h3>
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {list.length === 0 && <li className="px-3 py-3 text-center text-xs text-slate-400">Belum ada status tambahan.</li>}
              {list.map((k) =>
                edit?.id === k.id ? (
                  <li key={k.id} className="space-y-2 px-3 py-2.5">
                    <input
                      value={edit.label}
                      onChange={(e) => setEdit({ ...edit, label: e.target.value })}
                      maxLength={50}
                      className="h-9 w-full rounded-md border border-slate-300 px-2.5 text-sm focus:border-brand-500 focus:outline-none"
                    />
                    {pilihWarna(edit.warna, (w) => setEdit({ ...edit, warna: w }), edit.label)}
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setEdit(null)} className="rounded-md px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100">Batal</button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => (await kirim(`/api/bdk/admin/status-peserta/${k.id}`, "PATCH", { label: edit.label, warna: edit.warna })) && setEdit(null)}
                        className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" /> Simpan
                      </button>
                    </div>
                  </li>
                ) : (
                  <li key={k.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <Badge label={k.label} warna={k.warna} />
                    <span className="flex items-center gap-1">
                      <button type="button" onClick={() => setEdit({ id: k.id, label: k.label, warna: k.warna })} aria-label="Ubah" className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => confirm(`Hapus status "${k.label}"? Peserta yang memakai status ini kembali ke status otomatis.`) && kirim(`/api/bdk/admin/status-peserta/${k.id}`, "DELETE")}
                        aria-label="Hapus"
                        className="grid h-8 w-8 place-items-center rounded-md text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </li>
                ),
              )}
            </ul>

            <form
              className="mt-4 space-y-2 rounded-lg border border-dashed border-slate-300 p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await kirim("/api/bdk/admin/status-peserta", "POST", { label, warna })) setLabel("");
              }}
            >
              <p className="text-xs font-semibold text-slate-700">Tambah status</p>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={50}
                placeholder="Mis. Prospek panas, Mundur, Pindah batch"
                className="h-9 w-full rounded-md border border-slate-300 px-2.5 text-sm focus:border-brand-500 focus:outline-none"
              />
              {pilihWarna(warna, setWarna, label)}
              <div className="flex justify-end">
                <button type="submit" disabled={busy || label.trim().length < 2} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Tambah
                </button>
              </div>
            </form>
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          </div>
        </div>
      )}
    </>
  );
}

function Badge({ label, warna }: { label: string; warna: string }) {
  const g = gayaWarna(warna);
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${g.tone}`} style={g.style}>{label}</span>;
}

/** Pilih warna: 8 preset atau warna custom bebas (color picker / kode hex). */
function PilihWarna({ nilai, set, contoh }: { nilai: string; set: (w: string) => void; contoh: string }) {
  const custom = HEX_RE.test(nilai);
  const [hex, setHex] = useState(custom ? nilai : "#0ea5e9");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(WARNA_STATUS).map(([k, w]) => (
          <button
            key={k}
            type="button"
            onClick={() => set(k)}
            title={w.label}
            className={`h-6 rounded-full px-2 text-[10px] font-semibold ${w.tone} ${nilai === k ? "ring-2 ring-brand-500 ring-offset-1" : ""}`}
          >
            {w.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => set(hex)}
          className={`inline-flex h-6 items-center gap-1 rounded-full border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-600 ${custom ? "ring-2 ring-brand-500 ring-offset-1" : ""}`}
        >
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: hex }} /> Custom
        </button>
      </div>
      {custom && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="color"
            value={hex}
            onChange={(e) => { setHex(e.target.value); set(e.target.value); }}
            aria-label="Pilih warna custom"
            className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
          />
          <input
            value={hex}
            onChange={(e) => {
              const v = e.target.value.trim();
              setHex(v);
              if (HEX_RE.test(v)) set(v.toLowerCase());
            }}
            maxLength={7}
            placeholder="#0ea5e9"
            className="h-8 w-24 rounded-md border border-slate-300 px-2 font-mono text-xs focus:border-brand-500 focus:outline-none"
          />
          <span className="text-[11px] text-slate-400">Pratinjau:</span>
          <Badge label={contoh.trim() || "Contoh status"} warna={HEX_RE.test(hex) ? hex : nilai} />
        </div>
      )}
    </div>
  );
}
