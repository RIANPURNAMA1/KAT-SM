"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CalendarDays, ClipboardCheck, Loader2, MessageCircle, RefreshCw, Settings2, Users } from "lucide-react";
import { hitungStatusPeserta, infoStatusPeserta } from "@/lib/bdk-ui/status-peserta";
import { useStatusKustom } from "@/components/bdk/StatusPesertaManual";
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
  /** Kunci kursi "{KAT}_{tanggal}_{jam}_{n}"; null bila jadwal batal/ditolak atau data lama. */
  slotKey?: string | null;
  kehadiran?: string;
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
    statusManual?: string | null;
  };
};

// Gaya sel tabel peserta, sama dengan tabel Data Pendaftar (kotak-kotak, header abu).
const TH = "whitespace-nowrap border-y border-r border-slate-200 bg-slate-100 px-3 py-3 font-medium";
const TD = "whitespace-nowrap border-b border-r border-slate-200 bg-white px-3 py-3.5 group-hover:bg-slate-50";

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
export default function LihatJadwal({
  kategoriAwal = "",
  waktuAwal = "mendatang",
  slotAwal = null,
}: {
  kategoriAwal?: string;
  waktuAwal?: "mendatang" | "lewat";
  /** Dari shortcut di /admin/jadwal: slot yang langsung dibuka. */
  slotAwal?: number | null;
}) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [sesi, setSesi] = useState<Sesi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [kategori, setKategori] = useState(kategoriAwal);
  const [waktu, setWaktu] = useState<"mendatang" | "lewat">(waktuAwal);
  const [pilih, setPilih] = useState<number | null>(slotAwal);
  const statusKustom = useStatusKustom();
  const slotAwalDipakai = useRef(false);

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
      // Shortcut ke slot tertentu: buka tab waktu & kategori yang memuat slot itu (sekali saja).
      if (slotAwal && !slotAwalDipakai.current) {
        slotAwalDipakai.current = true;
        const s = (ja.data as Slot[]).find((x) => x.id === slotAwal);
        if (s) {
          setWaktu(s.tanggal < hariIniWib() ? "lewat" : "mendatang");
          setKategori((k) => (k && k !== s.kategori ? s.kategori : k));
          setPilih(s.id);
        }
      }
    } catch {
      setError("Gagal memuat data jadwal.");
    } finally {
      setLoading(false);
    }
  }, [slotAwal]);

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
        (p) => {
          if (p.tanggal !== slot.tanggal || p.jam !== slot.jam) return false;
          // Kursi dikenali dari slotKey (sama dengan hitungan "terisi" & /admin/jadwal), sehingga peserta yang
          // dimasukkan dari waiting list ke kategori lain tetap tampil. Data lama tanpa kategori: pakai posisi peserta.
          if (p.slotKey && /^[A-D]_/.test(p.slotKey)) return p.slotKey.startsWith(`${slot.kategori}_${slot.tanggal}_${slot.jam}_`);
          return (p.pendaftaran.posisiKonsultasi ?? "A").toUpperCase() === slot.kategori;
        },
      )
      .sort((a, b) => Number(STATUS_AKTIF.has(b.status)) - Number(STATUS_AKTIF.has(a.status)) || a.pendaftaran.nama.localeCompare(b.pendaftaran.nama));
  }, [sesi, slot]);

  const pill = (on: boolean) =>
    `rounded-full px-2 py-1.5 text-center text-xs font-medium ring-1 transition-colors sm:px-3 ${
      on ? "bg-primary text-white ring-primary" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
    }`;

  return (
    // Di HP tinggi mengikuti isi (halaman bisa di-scroll); di desktop panel tetap setinggi layar dengan scroll di dalam.
    <div className="flex flex-col rounded-md border border-white/80 bg-white/85 shadow-card lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-slate-100 p-3 sm:p-4 lg:flex-row lg:items-center">
        <div className="grid grid-cols-5 gap-1.5 sm:flex sm:flex-wrap">
          <button type="button" onClick={() => setKategori("")} className={pill(kategori === "")}>
            <span className="sm:hidden">Semua</span>
            <span className="hidden sm:inline">Semua kategori</span>
          </button>
          {POSISI_OPSI.map((o) => (
            <button key={o.kode} type="button" title={o.label} onClick={() => setKategori(o.kode)} className={pill(kategori === o.kode)}>
              <span className="sm:hidden">{o.kode}</span>
              <span className="hidden sm:inline">Kategori {o.kode}</span>
            </button>
          ))}
        </div>
        <div className="flex shrink-0 rounded-full bg-slate-100 p-1 text-xs font-medium sm:inline-flex">
          {(["mendatang", "lewat"] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWaktu(w)}
              className={`flex-1 rounded-full px-3 py-1.5 transition-colors sm:flex-none sm:py-1 ${waktu === w ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
            >
              {w === "mendatang" ? "Akan datang" : "Sudah lewat"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center lg:ml-auto">
          <button
            type="button"
            onClick={muat}
            disabled={loading}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-2 text-xs sm:gap-2 sm:px-4 sm:text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:h-10 sm:flex-none"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Muat ulang
          </button>
          <Link
            href="/admin/bdk/jadwal"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-2 text-xs sm:gap-2 sm:px-4 sm:text-sm font-semibold text-white hover:bg-primary-700 sm:h-10 sm:flex-none"
          >
            <Settings2 className="h-4 w-4" /> Kelola jadwal
          </Link>
          <Link
            href={slot ? `/admin/bdk/absensi/${slot.id}` : "/admin/bdk/absensi"}
            title={slot ? "Absensi slot yang sedang dipilih" : "Absensi BP"}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-primary/30 bg-white px-2 text-xs sm:gap-2 sm:px-4 sm:text-sm font-semibold text-primary hover:bg-primary/5 sm:h-10 sm:flex-none"
          >
            <ClipboardCheck className="h-4 w-4" /> Absensi BP
          </Link>
        </div>
      </div>

      {loading && slots.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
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
          <Link href="/admin/bdk/jadwal" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Tambah slot di halaman jadwal <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[minmax(15rem,20rem)_1fr] lg:min-h-0 lg:flex-1 lg:overflow-hidden">
          {/* Daftar slot: di HP berjejer & digeser ke samping, di desktop daftar vertikal */}
          <ul className="flex gap-2 overflow-x-auto border-b border-slate-100 p-3 md:block md:space-y-2 md:overflow-x-visible md:border-b-0 md:border-r lg:min-h-0 lg:overflow-y-auto" aria-label="Daftar slot jadwal">
            {tampil.map((s) => {
              const on = s.id === pilih;
              const penuh = s.sisa <= 0;
              const persen = s.kuota > 0 ? Math.min(100, Math.round((s.terisi / s.kuota) * 100)) : 0;
              return (
                <li key={s.id} className="w-[210px] shrink-0 md:w-auto">
                  <button
                    type="button"
                    onClick={() => setPilih(s.id)}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-md p-3 text-left ring-1 transition ${
                      on ? "bg-primary/5 ring-2 ring-primary" : "ring-slate-200 hover:bg-slate-50"
                    } ${s.aktif ? "" : "opacity-60"}`}
                  >
                    <span title={formatPosisi(s.kategori)} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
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
          <section className="p-3 sm:p-5 lg:min-h-0 lg:overflow-y-auto">
            {slot && (
              <>
                <header className="mb-3 sm:mb-4">
                  <p className="text-xs font-medium text-slate-500">{formatPosisi(slot.kategori)}</p>
                  <h2 className="mt-0.5 text-base font-bold text-slate-900 sm:text-lg">
                    {formatTanggal(slot.tanggal)} · {slot.jam} WIB
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm text-slate-600">
                      <Users className="h-4 w-4 text-slate-400" />
                      {slot.terisi} dari {slot.kuota} kursi terisi · sisa {slot.sisa}
                    </p>
                    {peserta.length > 0 && (
                      <Link href={`/admin/bdk/absensi/${slot.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
                        <ClipboardCheck className="h-3.5 w-3.5" /> Absen peserta slot ini
                      </Link>
                    )}
                  </div>
                </header>

                {peserta.length === 0 ? (
                  <div className="rounded-md border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                    <p>Belum ada peserta yang memilih slot ini.</p>
                    <p className="mt-1 text-xs">
                      Peserta muncul di sini setelah memilih jadwal, atau tambahkan manual di{" "}
                      <Link href="/admin/bdk/jadwal" className="font-medium text-primary hover:underline">
                        halaman jadwal
                      </Link>
                      .
                    </p>
                  </div>
                ) : (
                  // Tabel peserta bergaya kotak-kotak seperti tabel Data Pendaftar; semua kolom tampil, geser ke samping di layar kecil.
                  <>
                  <ul className="space-y-2.5 md:hidden">
                    {peserta.map((p, i) => {
                      const st = STATUS_LABEL[p.status];
                      const d = p.pendaftaran;
                      const kota = d.provinsi === "Luar Negeri" ? d.desa : d.kabupaten;
                      const sp = infoStatusPeserta(
                        hitungStatusPeserta({ aksesAktifAt: d.aksesAktifAt, jadwalStatus: p.status, kehadiran: p.kehadiran }),
                        d.statusManual,
                        statusKustom,
                      );
                      return (
                        <li key={p.id} className="rounded-md border border-slate-200 bg-white p-3">
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-500">{i + 1}</span>
                            <div className="min-w-0 flex-1">
                              <Link href={`/admin/bdk/pendaftar/${d.id}`} className="block truncate text-sm font-semibold text-slate-900 hover:text-primary">{d.nama}</Link>
                              <p className="truncate text-xs text-slate-500">{d.email || "-"}</p>
                              <p className="font-mono text-xs text-slate-600">{d.whatsapp || "-"}</p>
                            </div>
                            <a
                              href={waLink(d.whatsapp)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Chat WhatsApp ${d.nama}`}
                              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </a>
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sp.tone}`} style={sp.style}>{sp.label}</span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st?.tone ?? "bg-slate-100 text-slate-600"}`}>{st?.label ?? p.status}</span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${d.aksesAktifAt ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                              Akses {d.aksesAktifAt ? "aktif" : "terkunci"}
                            </span>
                          </div>
                          {(kota || d.status) && (
                            <p className="mt-2 text-xs text-slate-500">{[kota, d.status].filter(Boolean).join(" · ")}</p>
                          )}
                          {p.catatan && <p className="mt-1.5 line-clamp-3 text-xs text-slate-500">{p.catatan}</p>}
                        </li>
                      );
                    })}
                  </ul>
                  <div className="hidden overflow-x-auto pb-1 md:block">
                    <table className="w-full min-w-[980px] border-separate border-spacing-0 text-left text-[13px]">
                      <thead>
                        <tr className="text-xs font-medium text-slate-500">
                          <th className={`${TH} w-12 rounded-l-lg border-l`}>#</th>
                          <th className={TH}>Nama</th>
                          <th className={TH}>WhatsApp</th>
                          <th className={TH}>Email</th>
                          <th className={TH}>Kota/Kabupaten</th>
                          <th className={TH}>Pekerjaan</th>
                          <th className={TH}>Status Peserta</th>
                          <th className={TH}>Status Jadwal</th>
                          <th className={TH}>Akses</th>
                          <th className={TH}>Catatan</th>
                          <th className={`${TH} sticky right-0 z-10 rounded-r-lg border-l text-right`}>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {peserta.map((p, i) => {
                          const st = STATUS_LABEL[p.status];
                          const d = p.pendaftaran;
                          const kota = d.provinsi === "Luar Negeri" ? d.desa : d.kabupaten;
                          const sp = infoStatusPeserta(
                            hitungStatusPeserta({ aksesAktifAt: d.aksesAktifAt, jadwalStatus: p.status, kehadiran: p.kehadiran }),
                            d.statusManual,
                            statusKustom,
                          );
                          return (
                            <tr key={p.id} className="group">
                              <td className={`${TD} border-l text-slate-400`}>{i + 1}</td>
                              <td className={`${TD} font-medium`}>
                                <Link href={`/admin/bdk/pendaftar/${d.id}`} className="text-slate-900 hover:text-primary hover:underline">{d.nama}</Link>
                              </td>
                              <td className={`${TD} font-mono text-xs text-slate-600`}>{d.whatsapp || "-"}</td>
                              <td className={`${TD} max-w-[220px] truncate text-slate-600`} title={d.email}>{d.email || "-"}</td>
                              <td className={`${TD} text-slate-600`}>{kota || "-"}</td>
                              <td className={`${TD} text-slate-600`}>{d.status || "-"}</td>
                              <td className={TD}>
                                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sp.tone}`} style={sp.style}>{sp.label}</span>
                              </td>
                              <td className={TD}>
                                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st?.tone ?? "bg-slate-100 text-slate-600"}`}>{st?.label ?? p.status}</span>
                              </td>
                              <td className={TD}>
                                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${d.aksesAktifAt ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                                  {d.aksesAktifAt ? "Aktif" : "Terkunci"}
                                </span>
                              </td>
                              <td className={`${TD} max-w-[240px] truncate text-xs text-slate-500`} title={p.catatan ?? ""}>{p.catatan || "-"}</td>
                              <td className={`${TD} sticky right-0 z-[1] border-l text-right`}>
                                <a
                                  href={waLink(d.whatsapp)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" /> Chat WA
                                </a>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
