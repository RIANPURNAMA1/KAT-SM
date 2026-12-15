"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, CalendarDays, ChevronRight, ClipboardCheck, Clock, Loader2, RefreshCw, Users } from "lucide-react";
import { formatTanggal } from "@/lib/bdk-ui/jadwal-format";
import { POSISI_OPSI, posisiLabel } from "@/lib/bdk-ui/posisi";

type SlotAbsensi = {
  id: number;
  kategori: string;
  tanggal: string;
  jam: string;
  kuota: number;
  aktif: boolean;
  peserta: number;
  hadir: number;
  tidakHadir: number;
  belum: number;
};

type Periode = "hari_ini" | "akan_datang" | "lewat" | "semua";

/** Tanggal hari ini di WIB, format "YYYY-MM-DD". */
function hariIniWib() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

export default function AbsensiBP() {
  const [data, setData] = useState<SlotAbsensi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [periode, setPeriode] = useState<Periode>("hari_ini");
  const [kategori, setKategori] = useState("");
  const [sembunyikanKosong, setSembunyikanKosong] = useState(true);

  function muat() {
    setLoading(true);
    setError("");
    fetch("/api/bdk/admin/absensi", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (!j.success) throw new Error(j.error || "Gagal memuat jadwal BP.");
        setData(j.data);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat jadwal BP."))
      .finally(() => setLoading(false));
  }

  useEffect(muat, []);

  const hariIni = hariIniWib();
  const jumlahPeriode = useMemo(() => {
    const c = { hari_ini: 0, akan_datang: 0, lewat: 0, semua: data.length };
    for (const s of data) {
      if (s.tanggal === hariIni) c.hari_ini++;
      else if (s.tanggal > hariIni) c.akan_datang++;
      else c.lewat++;
    }
    return c;
  }, [data, hariIni]);

  const tampil = data
    .filter((s) => {
      if (periode === "hari_ini" && s.tanggal !== hariIni) return false;
      if (periode === "akan_datang" && s.tanggal <= hariIni) return false;
      if (periode === "lewat" && s.tanggal >= hariIni) return false;
      if (kategori && s.kategori !== kategori) return false;
      if (sembunyikanKosong && s.peserta === 0) return false;
      return true;
    })
    // Akan datang: yang terdekat dulu. Lainnya: yang terbaru dulu.
    .sort((a, b) => {
      const ka = `${a.tanggal} ${a.jam}`;
      const kb = `${b.tanggal} ${b.jam}`;
      return periode === "akan_datang" || periode === "hari_ini" ? ka.localeCompare(kb) : kb.localeCompare(ka);
    });

  const tabs: { key: Periode; label: string }[] = [
    { key: "hari_ini", label: "Hari ini" },
    { key: "akan_datang", label: "Akan datang" },
    { key: "lewat", label: "Sudah lewat" },
    { key: "semua", label: "Semua" },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ClipboardCheck className="h-5 w-5 text-brand-600" /> Absensi Business Presentation
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Pilih jadwal BP, lalu ceklis kehadiran pesertanya. Hasil absen langsung masuk ke Status Peserta.
          </p>
        </div>
        <button
          type="button"
          onClick={muat}
          disabled={loading}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Muat ulang
        </button>
      </header>

      <div role="tablist" aria-label="Periode jadwal" className="flex gap-1 overflow-x-auto rounded-md bg-slate-100 p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={periode === t.key}
            onClick={() => setPeriode(t.key)}
            className={`flex flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              periode === t.key ? "bg-white text-brand-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
            <span className="rounded-full bg-slate-200/80 px-1.5 text-[11px] text-slate-600">{jumlahPeriode[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={kategori}
          onChange={(e) => setKategori(e.target.value)}
          aria-label="Filter kategori"
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-brand-500 focus:outline-none"
        >
          <option value="">Semua kategori</option>
          {POSISI_OPSI.map((o) => (
            <option key={o.kode} value={o.kode}>
              Kategori {o.kode}
            </option>
          ))}
        </select>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={sembunyikanKosong}
            onChange={(e) => setSembunyikanKosong(e.target.checked)}
            className="h-4 w-4 accent-[#0052A4]"
          />
          Sembunyikan jadwal tanpa peserta
        </label>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700 ring-1 ring-red-200">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}

      {loading && data.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat jadwal BP...
        </div>
      ) : tampil.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 bg-white px-4 py-14 text-center text-sm text-slate-500">
          Tidak ada jadwal BP{periode === "hari_ini" ? " hari ini" : ""} yang punya peserta.
          {sembunyikanKosong && " Matikan filter “Sembunyikan jadwal tanpa peserta” untuk melihat semua slot."}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {tampil.map((s) => {
            const selesai = s.peserta > 0 && s.belum === 0;
            return (
              <li key={s.id}>
                <Link
                  href={`/admin/bdk/absensi/${s.id}`}
                  className="group flex h-full flex-col rounded-md bg-white p-4 shadow-sm ring-1 ring-slate-200/70 transition hover:ring-brand-500/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <CalendarDays className="h-4 w-4 shrink-0 text-brand-600" />
                        {formatTanggal(s.tanggal)}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5 shrink-0" /> {s.jam} WIB
                        {s.tanggal === hariIni && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">Hari ini</span>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-600">
                      Kategori {s.kategori}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-1 text-xs text-slate-500">{posisiLabel(s.kategori)}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                      <Users className="h-3 w-3" /> {s.peserta}/{s.kuota} peserta
                    </span>
                    {s.hadir > 0 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">{s.hadir} hadir</span>}
                    {s.tidakHadir > 0 && (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-700">{s.tidakHadir} tidak hadir</span>
                    )}
                    {s.belum > 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">{s.belum} belum diabsen</span>}
                    {selesai && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-white">Absen lengkap</span>}
                    <ChevronRight className="ml-auto h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
