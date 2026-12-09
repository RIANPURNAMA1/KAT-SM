"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Briefcase, CalendarDays, Loader2, Mail, MapPin, MessageCircle, Phone, RefreshCw, Settings2, Users } from "lucide-react";
import EventSelect from "@/components/bdk/EventSelect";
import { formatTanggal, STATUS_LABEL } from "@/lib/bdk-ui/jadwal-format";
import { POSISI_OPSI, formatPosisi } from "@/lib/bdk-ui/posisi";

type Slot = {
  id: number;
  kategori: string;
  tanggal: string;
  jam: string;
  kuota: number;
  aktif: boolean;
  terisi: number;
  sisa: number;
};

type Sesi = {
  id: number;
  tanggal: string;
  jam: string;
  status: string;
  catatan: string | null;
  pendaftaran: {
    id: number;
    nama: string;
    whatsapp: string;
    email: string;
    posisiKonsultasi: string | null;
    eventStatus: string;
    status: string;
    provinsi: string;
    kabupaten: string;
    desa: string;
    aksesAktifAt: string | null;
  };
};

const STATUS_AKTIF = new Set(["menunggu", "dikonfirmasi"]);
const hariIniWib = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const waLink = (no: string) => {
  const d = no.replace(/\D/g, "");
  return `https://wa.me/${d.startsWith("0") ? `62${d.slice(1)}` : d}`;
};

/**
 * Tab "Lihat jadwal" di Data Pendaftar: daftar slot Business Presentation (sama dengan /admin/jadwal),
 * klik slot untuk melihat peserta yang terdaftar di slot tersebut.
 */
export default function LihatJadwal({ kategoriAwal = "" }: { kategoriAwal?: string }) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [sesi, setSesi] = useState<Sesi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [kategori, setKategori] = useState(kategoriAwal);
  const [waktu, setWaktu] = useState<"mendatang" | "lewat">("mendatang");
  const [pilih, setPilih] = useState<number | null>(null);
  const [simpan, setSimpan] = useState<number | null>(null);
  const [pesan, setPesan] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!pesan) return;
    const t = setTimeout(() => setPesan(null), 3000);
    return () => clearTimeout(t);
  }, [pesan]);

  /** Ubah Status Join Program peserta (endpoint yang sama dengan tabel Data Pendaftar). */
  async function ubahStatusJoin(pendaftaranId: number, next: string) {
    const ubahLokal = (v: string) =>
      setSesi((list) =>
        list.map((x) => (x.pendaftaran.id === pendaftaranId ? { ...x, pendaftaran: { ...x.pendaftaran, eventStatus: v } } : x)),
      );
    const prev = sesi.find((x) => x.pendaftaran.id === pendaftaranId)?.pendaftaran.eventStatus ?? "";
    ubahLokal(next);
    setSimpan(pendaftaranId);
    try {
      const res = await fetch(`/api/bdk/pendaftaran/${pendaftaranId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventStatus: next }),
      });
      if (!res.ok) throw new Error();
      setPesan({ ok: true, text: "Status Join Program disimpan." });
    } catch {
      ubahLokal(prev);
      setPesan({ ok: false, text: "Gagal menyimpan Status Join Program. Coba lagi." });
    } finally {
      setSimpan(null);
    }
  }

  const muat = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [a, b] = await Promise.all([
        fetch("/api/bdk/admin/jadwal/slot", { cache: "no-store" }),
        fetch("/api/bdk/admin/jadwal", { cache: "no-store" }),
      ]);
      const ja = await a.json();
      const jb = await b.json();
      if (!a.ok || !b.ok || !ja.success || !jb.success) throw new Error(ja.error || jb.error);
      setSlots(ja.data);
      setSesi(jb.data);
    } catch {
      setError("Gagal memuat data jadwal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const hariIni = hariIniWib();
  const tampil = useMemo(() => {
    const list = slots.filter(
      (s) => (!kategori || s.kategori === kategori) && (waktu === "mendatang" ? s.tanggal >= hariIni : s.tanggal < hariIni),
    );
    // Mendatang: terdekat dulu. Sudah lewat: terbaru dulu.
    return waktu === "lewat" ? list.reverse() : list;
  }, [slots, kategori, waktu, hariIni]);

  // Pilih slot pertama otomatis agar panel kanan tidak kosong.
  useEffect(() => {
    if (!tampil.some((s) => s.id === pilih)) setPilih(tampil[0]?.id ?? null);
  }, [tampil, pilih]);

  const slot = slots.find((s) => s.id === pilih) ?? null;
  const peserta = useMemo(() => {
    if (!slot) return [];
    return sesi
      .filter(
        (p) => p.tanggal === slot.tanggal && p.jam === slot.jam && (p.pendaftaran.posisiKonsultasi ?? "A") === slot.kategori,
      )
      .sort((a, b) => Number(STATUS_AKTIF.has(b.status)) - Number(STATUS_AKTIF.has(a.status)) || a.pendaftaran.nama.localeCompare(b.pendaftaran.nama));
  }, [sesi, slot]);

  const pill = (on: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors ${
      on ? "bg-primary text-white ring-brand-500" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
    }`;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-white/80 bg-white/85 shadow-card">
      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setKategori("")} className={pill(kategori === "")}>
            Semua kategori
          </button>
          {POSISI_OPSI.map((o) => (
            <button key={o.kode} type="button" title={o.label} onClick={() => setKategori(o.kode)} className={pill(kategori === o.kode)}>
              Kategori {o.kode}
            </button>
          ))}
        </div>
        <div className="inline-flex shrink-0 rounded-full bg-slate-100 p-1 text-xs font-medium">
          {(["mendatang", "lewat"] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWaktu(w)}
              className={`rounded-full px-3 py-1 transition-colors ${waktu === w ? "bg-white text-brand-600 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
            >
              {w === "mendatang" ? "Akan datang" : "Sudah lewat"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 lg:ml-auto">
          <button
            type="button"
            onClick={muat}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Muat ulang
          </button>
          <Link
            href="/admin/bdk/jadwal"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-700"
          >
            <Settings2 className="h-4 w-4" /> Kelola jadwal
          </Link>
        </div>
      </div>

      {loading && slots.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        </div>
      ) : error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-red-600">
          <AlertCircle className="h-6 w-6" /> {error}
        </div>
      ) : tampil.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-16 text-center">
          <CalendarDays className="h-8 w-8 text-slate-300" />
          <p className="mt-3 text-sm text-slate-500">
            {waktu === "mendatang" ? "Belum ada slot jadwal yang akan datang" : "Belum ada slot jadwal yang sudah lewat"}
            {kategori ? ` untuk kategori ${kategori}` : ""}.
          </p>
          <Link href="/admin/bdk/jadwal" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
            Tambah slot di halaman jadwal <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[minmax(16rem,22rem)_1fr]">
          {/* Daftar slot */}
          <ul className="min-h-0 space-y-2 overflow-y-auto border-b border-slate-100 p-3 md:border-b-0 md:border-r" aria-label="Daftar slot jadwal">
            {tampil.map((s) => {
              const on = s.id === pilih;
              const penuh = s.sisa <= 0;
              const persen = s.kuota > 0 ? Math.min(100, Math.round((s.terisi / s.kuota) * 100)) : 0;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setPilih(s.id)}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-md p-3 text-left ring-1 transition ${
                      on ? "bg-primary/5 ring-2 ring-brand-500" : "ring-slate-200 hover:bg-slate-50"
                    } ${s.aktif ? "" : "opacity-60"}`}
                  >
                    <span title={formatPosisi(s.kategori)} className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brand-50 text-sm font-bold text-brand-600">
                      {s.kategori}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">{formatTanggal(s.tanggal)}</span>
                      <span className="block text-xs text-slate-500">
                        {s.jam} WIB{!s.aktif && " · Nonaktif"}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                          <span className={`block h-full rounded-full ${penuh ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${persen}%` }} />
                        </span>
                        <span className="text-[11px] text-slate-500">
                          <b className="text-slate-700">{s.terisi}</b>/{s.kuota}
                          {penuh && <span className="ml-1 font-semibold text-amber-700">Penuh</span>}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Peserta slot terpilih */}
          <section className="min-h-0 overflow-y-auto p-5">
            {slot && (
              <>
                <header className="mb-4">
                  <p className="text-xs font-medium text-slate-500">{formatPosisi(slot.kategori)}</p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                    {formatTanggal(slot.tanggal)} · {slot.jam} WIB
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                    <Users className="h-4 w-4 text-slate-400" />
                    {slot.terisi} dari {slot.kuota} kursi terisi · sisa {slot.sisa}
                  </p>
                </header>

                {pesan && (
                  <p
                    role={pesan.ok ? "status" : "alert"}
                    className={`mb-3 rounded-md px-3 py-2 text-sm font-medium ${pesan.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                  >
                    {pesan.text}
                  </p>
                )}
                {peserta.length === 0 ? (
                  <div className="rounded-md border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                    <p>Belum ada peserta yang memilih slot ini.</p>
                    <p className="mt-1 text-xs">
                      Peserta muncul di sini setelah memilih jadwal, atau tambahkan manual di{" "}
                      <Link href="/admin/bdk/jadwal" className="font-medium text-brand-600 hover:underline">
                        halaman jadwal
                      </Link>
                      .
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {peserta.map((p, i) => {
                      const st = STATUS_LABEL[p.status];
                      const d = p.pendaftaran;
                      const kota = d.provinsi === "Luar Negeri" ? d.desa : d.kabupaten;
                      return (
                        <li key={p.id} className="rounded-md p-4 ring-1 ring-slate-200">
                          {/* Kepala: nama + status jadwal */}
                          <div className="flex flex-wrap items-start gap-3">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-600">
                              {i + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <Link href={`/admin/bdk/pendaftar/${d.id}`} className="text-[15px] font-semibold text-slate-900 hover:text-brand-600 hover:underline">
                                {d.nama}
                              </Link>
                              <div className="mt-1 flex flex-wrap gap-1.5">
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st?.tone ?? "bg-slate-100 text-slate-600"}`}>
                                  Jadwal: {st?.label ?? p.status}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                    d.aksesAktifAt ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  Akses {d.aksesAktifAt ? "aktif" : "terkunci"}
                                </span>
                              </div>
                            </div>
                            <a
                              href={waLink(d.whatsapp)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <MessageCircle className="h-3.5 w-3.5" /> Chat WA
                            </a>
                          </div>

                          {/* Data peserta */}
                          <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                            <div className="flex min-w-0 items-center gap-2 text-slate-600">
                              <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                              <dt className="sr-only">WhatsApp</dt>
                              <dd className="truncate">{d.whatsapp || "-"}</dd>
                            </div>
                            <div className="flex min-w-0 items-center gap-2 text-slate-600">
                              <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                              <dt className="sr-only">Email</dt>
                              <dd className="truncate">{d.email || "-"}</dd>
                            </div>
                            <div className="flex min-w-0 items-center gap-2 text-slate-600">
                              <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                              <dt className="sr-only">Kota/Kabupaten</dt>
                              <dd className="truncate">{kota || "-"}</dd>
                            </div>
                            <div className="flex min-w-0 items-center gap-2 text-slate-600">
                              <Briefcase className="h-4 w-4 shrink-0 text-slate-400" />
                              <dt className="sr-only">Pekerjaan</dt>
                              <dd className="truncate">{d.status || "-"}</dd>
                            </div>
                          </dl>
                          {p.catatan && <p className="mt-2 text-xs text-slate-600">Catatan: {p.catatan}</p>}

                          {/* Status Join Program (bisa diubah) */}
                          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                            <span className="text-xs font-semibold text-slate-500">Status Join Program</span>
                            <EventSelect value={d.eventStatus ?? ""} onChange={(v) => ubahStatusJoin(d.id, v)} />
                            {simpan === d.id && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
