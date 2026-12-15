"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Search, UserPlus } from "lucide-react";

type Calon = {
  id: number;
  nama: string;
  whatsapp: string;
  email: string;
  posisi: string | null;
  aktif: boolean;
  waiting: boolean;
};

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";

/**
 * Tambah peserta manual ke slot: tampilkan daftar pendaftar yang belum punya jadwal aktif,
 * bisa dicari dan dicentang (satu atau banyak), lalu ditambahkan sekaligus.
 */
export default function TambahPeserta({
  slotId,
  sisa,
  onSelesai,
}: {
  slotId: number;
  sisa: number;
  onSelesai: (pesan: { ok: boolean; text: string }) => void;
}) {
  const [q, setQ] = useState("");
  const [cari, setCari] = useState("");
  const [daftar, setDaftar] = useState<Calon[]>([]);
  const [total, setTotal] = useState(0);
  const [adaLagi, setAdaLagi] = useState(false);
  const [halaman, setHalaman] = useState(1);
  const [memuat, setMemuat] = useState(true);
  const [pilih, setPilih] = useState<Map<number, string>>(new Map());
  const [menambah, setMenambah] = useState(false);

  // Debounce pencarian.
  useEffect(() => {
    const t = setTimeout(() => setCari(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const muat = useCallback(
    async (hal: number, kata: string, tambahkan: boolean) => {
      setMemuat(true);
      try {
        const res = await fetch(
          `/api/bdk/admin/jadwal/slot/${slotId}/peserta?search=${encodeURIComponent(kata)}&page=${hal}`,
          { cache: "no-store" },
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "Gagal memuat peserta.");
        setDaftar((lama) => (tambahkan ? [...lama, ...json.data] : json.data));
        setTotal(json.total);
        setAdaLagi(json.ada_lagi);
        setHalaman(hal);
      } catch (e) {
        onSelesai({ ok: false, text: e instanceof Error ? e.message : "Gagal memuat peserta." });
      } finally {
        setMemuat(false);
      }
    },
    [slotId, onSelesai],
  );

  useEffect(() => {
    void muat(1, cari, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cari, slotId]);

  function ubah(c: Calon) {
    setPilih((lama) => {
      const baru = new Map(lama);
      if (baru.has(c.id)) baru.delete(c.id);
      else baru.set(c.id, c.nama);
      return baru;
    });
  }

  const semuaTercentang = daftar.length > 0 && daftar.every((c) => pilih.has(c.id));
  function ubahSemua() {
    setPilih((lama) => {
      const baru = new Map(lama);
      if (semuaTercentang) daftar.forEach((c) => baru.delete(c.id));
      else daftar.forEach((c) => baru.set(c.id, c.nama));
      return baru;
    });
  }

  async function tambah() {
    if (pilih.size === 0) return;
    setMenambah(true);
    try {
      const res = await fetch(`/api/bdk/admin/jadwal/slot/${slotId}/peserta`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pendaftaranIds: Array.from(pilih.keys()) }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Peserta belum bisa ditambahkan.");
      const ok = (json.berhasil as { nama: string }[]).length;
      const gagal = json.gagal as { nama: string; alasan: string }[];
      setPilih(new Map());
      void muat(1, cari, false); // buang peserta yang baru ditambahkan dari daftar
      onSelesai({
        ok: gagal.length === 0,
        text:
          `${ok} peserta berhasil ditambahkan ke jadwal ini.` +
          (gagal.length ? ` Gagal: ${gagal.map((g) => `${g.nama} (${g.alasan})`).join("; ")}` : ""),
      });
    } catch (e) {
      onSelesai({ ok: false, text: e instanceof Error ? e.message : "Peserta belum bisa ditambahkan." });
    } finally {
      setMenambah(false);
    }
  }

  const melebihi = pilih.size > sisa;

  if (sisa <= 0) {
    return (
      <div className="mt-3 border-t border-slate-200 pt-3">
        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <UserPlus className="h-3.5 w-3.5 text-brand-600" /> Tambah peserta manual
        </p>
        <p className="text-xs text-amber-700">
          Slot ini sudah penuh. Naikkan kuota lewat tombol Ubah untuk menambah peserta.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-3 border-t border-slate-200 pt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <UserPlus className="h-3.5 w-3.5 text-brand-600" /> Tambah peserta manual
        </p>
        <span className="text-[11px] text-slate-500">Sisa kursi: {sisa}</span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama, email, atau WhatsApp"
          className={inputCls}
        />
        {memuat && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />
        )}
      </div>

      <div className="mt-2 overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
        <label className="flex cursor-pointer items-center gap-3 border-b border-slate-100 bg-slate-50 px-3 py-2">
          <input
            type="checkbox"
            checked={semuaTercentang}
            onChange={ubahSemua}
            disabled={daftar.length === 0}
            className="h-4 w-4 rounded border-slate-300 text-brand-600"
          />
          <span className="text-xs font-semibold text-slate-600">
            Pilih semua di daftar ini{" "}
            <span className="font-normal text-slate-400">
              ({daftar.length} dari {total} peserta tanpa jadwal)
            </span>
          </span>
        </label>

        {daftar.length === 0 && !memuat ? (
          <p className="px-3 py-6 text-center text-xs text-slate-500">
            {cari ? "Peserta tidak ditemukan." : "Semua peserta sudah punya jadwal aktif."}
          </p>
        ) : (
          <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
            {daftar.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={pilih.has(c.id)}
                    onChange={() => ubah(c)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-slate-900">{c.nama}</span>
                      {c.posisi && (
                        <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-600">
                          Kategori {c.posisi}
                        </span>
                      )}
                      {c.waiting && (
                        <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                          Waitinglist
                        </span>
                      )}
                      {!c.aktif && (
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                          Belum aktif
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {c.whatsapp} · {c.email}
                    </span>
                  </span>
                </label>
              </li>
            ))}
            {adaLagi && (
              <li className="p-2 text-center">
                <button
                  type="button"
                  disabled={memuat}
                  onClick={() => void muat(halaman + 1, cari, true)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-brand-600 hover:bg-primary/5 disabled:opacity-60"
                >
                  Tampilkan lebih banyak
                </button>
              </li>
            )}
          </ul>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className={`text-xs ${melebihi ? "font-semibold text-red-600" : "text-slate-500"}`}>
          {pilih.size === 0
            ? "Centang peserta yang ingin ditambahkan."
            : melebihi
              ? `${pilih.size} dipilih, melebihi sisa kursi (${sisa}). Kurangi pilihan atau naikkan kuota.`
              : `${pilih.size} peserta dipilih.`}
        </p>
        <div className="flex gap-2">
          {pilih.size > 0 && (
            <button
              type="button"
              onClick={() => setPilih(new Map())}
              disabled={menambah}
              className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Kosongkan
            </button>
          )}
          <button
            type="button"
            onClick={tambah}
            disabled={menambah || pilih.size === 0 || melebihi}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {menambah ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
            Tambahkan{pilih.size > 0 ? ` (${pilih.size})` : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
