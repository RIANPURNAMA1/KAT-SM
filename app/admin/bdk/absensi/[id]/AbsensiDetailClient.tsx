"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  NotebookPen,
  X,
  Clock,
  Loader2,
  MessageCircle,
  RotateCcw,
  UserX,
} from "lucide-react";
import { formatTanggal } from "@/lib/bdk-ui/jadwal-format";
import { posisiLabel } from "@/lib/bdk-ui/posisi";
import { HASIL_TAGS, SUHU_MINAT, isSuhu, type SuhuMinat } from "@/lib/bdk-ui/hasil-bp";

type Kehadiran = "" | "hadir" | "tidak_hadir";
type Peserta = {
  sesiId: number;
  status: string;
  kehadiran: Kehadiran;
  alasanTidakHadir: string | null;
  absenAt: string | null;
  suhuMinat: string | null;
  hasilTags: string[];
  hasilCatatan: string | null;
  pendaftaran: {
    id: number;
    nama: string;
    whatsapp: string;
    email: string;
    posisiKonsultasi: string | null;
    aksesAktif: boolean;
  };
};
type Slot = { id: number; kategori: string; tanggal: string; jam: string; kuota: number; aktif: boolean };
type Msg = { ok: boolean; text: string } | null;
type HasilBp = { suhu: SuhuMinat; tags: string[]; catatan: string };

/** Pilihan cepat keterangan tidak hadir (admin tetap bisa menulis sendiri). */
const ALASAN_CEPAT = ["Sakit", "Ada urusan mendadak", "Tidak bisa dihubungi", "Lupa jadwal", "Kendala sinyal/teknis", "Minta jadwal ulang"];

// Gaya sel tabel, sama dengan tabel Data Pendaftar (kotak-kotak, header abu).
const TH = "whitespace-nowrap border-y border-r border-slate-200 bg-slate-100 px-3 py-3 font-medium";
const TD = "border-b border-r border-slate-200 px-3 py-3 align-middle";
const TDW = "whitespace-nowrap border-b border-r border-slate-200 px-3 py-3"; // tabel desktop (semua kolom)
const TD_TANPA_PADDING = "border-b border-r border-slate-200 p-0 align-middle"; // sel berisi tombol selebar sel

const waLink = (no: string) => `https://wa.me/${no.replace(/\D/g, "").replace(/^0/, "62")}`;

export default function AbsensiSlot() {
  const { id } = useParams<{ id: string }>();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [peserta, setPeserta] = useState<Peserta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [simpan, setSimpan] = useState<number | null>(null);
  const [massal, setMassal] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  /** Draf keterangan tidak hadir per sesi (belum disimpan). */
  const [draf, setDraf] = useState<Record<number, string>>({});
  /** Peserta yang sedang diisi catatan hasil BP (popup saat menandai hadir / ubah catatan). */
  const [catatanUntuk, setCatatanUntuk] = useState<Peserta | null>(null);
  /** Baris yang sedang dibuka (dropdown data lain). */
  const [buka, setBuka] = useState<Set<number>>(new Set());
  const toggle = (sesiId: number) =>
    setBuka((old) => {
      const n = new Set(old);
      if (n.has(sesiId)) n.delete(sesiId);
      else n.add(sesiId);
      return n;
    });

  const muat = useCallback(() => {
    setLoading(true);
    setError("");
    fetch(`/api/bdk/admin/absensi/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (!j.success) throw new Error(j.error || "Gagal memuat peserta.");
        setSlot(j.data.slot);
        setPeserta(j.data.peserta);
        setDraf({});
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat peserta."))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(muat, [muat]);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3000);
    return () => clearTimeout(t);
  }, [msg]);

  async function kirim(sesiId: number, kehadiran: Kehadiran, alasan = "", hasil?: HasilBp) {
    const res = await fetch(`/api/bdk/admin/absensi/sesi/${sesiId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kehadiran, alasan, ...(hasil ? { suhu: hasil.suhu, tags: hasil.tags, catatan: hasil.catatan } : {}) }),
    });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j?.success) throw new Error(j?.error || "Absensi gagal disimpan.");
    const d = j.data as Pick<Peserta, "kehadiran" | "alasanTidakHadir" | "absenAt" | "suhuMinat" | "hasilCatatan"> & { hasilTags: unknown };
    return { ...d, hasilTags: Array.isArray(d.hasilTags) ? (d.hasilTags as string[]) : [] };
  }

  async function ubah(p: Peserta, kehadiran: Kehadiran, alasan = "", hasil?: HasilBp): Promise<boolean> {
    setSimpan(p.sesiId);
    try {
      const d = await kirim(p.sesiId, kehadiran, alasan, hasil);
      setPeserta((list) => list.map((x) => (x.sesiId === p.sesiId ? { ...x, ...d } : x)));
      setDraf((m) => {
        const n = { ...m };
        delete n[p.sesiId];
        return n;
      });
      setMsg({
        ok: true,
        text:
          kehadiran === "hadir"
            ? p.kehadiran === "hadir"
              ? `Catatan BP ${p.pendaftaran.nama} disimpan.`
              : `${p.pendaftaran.nama} ditandai Hadir BP.`
            : kehadiran === "tidak_hadir"
              ? `${p.pendaftaran.nama} ditandai Tidak Hadir BP.`
              : `Absen ${p.pendaftaran.nama} dibatalkan.`,
      });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Absensi gagal disimpan." });
      return false;
    } finally {
      setSimpan(null);
    }
  }

  async function semuaHadir() {
    const target = peserta.filter((p) => p.kehadiran === "");
    if (target.length === 0) return;
    setMassal(true);
    let gagal = 0;
    for (const p of target) {
      try {
        const d = await kirim(p.sesiId, "hadir");
        setPeserta((list) => list.map((x) => (x.sesiId === p.sesiId ? { ...x, ...d } : x)));
      } catch {
        gagal++;
      }
    }
    setMassal(false);
    setMsg(
      gagal
        ? { ok: false, text: `${target.length - gagal} peserta ditandai hadir, ${gagal} gagal disimpan.` }
        : { ok: true, text: `${target.length} peserta ditandai Hadir BP.` },
    );
  }

  const hadir = peserta.filter((p) => p.kehadiran === "hadir").length;
  const tidakHadir = peserta.filter((p) => p.kehadiran === "tidak_hadir").length;
  const belum = peserta.length - hadir - tidakHadir;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {catatanUntuk && (
        <ModalHasilBp
          p={catatanUntuk}
          busy={simpan === catatanUntuk.sesiId}
          onClose={() => setCatatanUntuk(null)}
          onSimpan={async (h) => {
            // Popup tetap terbuka bila gagal, agar isian tidak hilang.
            if (await ubah(catatanUntuk, "hadir", "", h)) setCatatanUntuk(null);
          }}
        />
      )}
      <Link href="/admin/bdk/absensi" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-4 w-4" /> Kembali ke daftar jadwal BP
      </Link>

      {msg && (
        <div
          role={msg.ok ? "status" : "alert"}
          className={`sticky top-2 z-30 flex items-start gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium shadow-sm ring-1 ${
            msg.ok ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"
          }`}
        >
          {msg.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
          <span className="flex-1">{msg.text}</span>
        </div>
      )}

      {error ? (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700 ring-1 ring-red-200">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </p>
      ) : loading && !slot ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat peserta...
        </div>
      ) : (
        slot && (
          <>
            <header className="rounded-md bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Absensi BP · Kategori {slot.kategori}</p>
                  <h1 className="mt-1 flex items-center gap-2 text-base font-bold text-slate-900">
                    <CalendarDays className="h-4 w-4 text-brand-600" /> {formatTanggal(slot.tanggal)}
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-slate-500">
                      <Clock className="h-3.5 w-3.5" /> {slot.jam} WIB
                    </span>
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-500">{posisiLabel(slot.kategori)}</p>
                </div>
                <button
                  type="button"
                  onClick={semuaHadir}
                  disabled={massal || belum === 0}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {massal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  Tandai semua hadir{belum > 0 ? ` (${belum})` : ""}
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-center sm:grid-cols-4">
                {[
                  { label: "Peserta", v: peserta.length, c: "text-slate-900" },
                  { label: "Hadir BP", v: hadir, c: "text-emerald-600" },
                  { label: "Tidak Hadir BP", v: tidakHadir, c: "text-rose-600" },
                  { label: "Belum diabsen", v: belum, c: "text-amber-600" },
                ].map((k) => (
                  <div key={k.label} className="rounded-lg bg-slate-50 px-2 py-2">
                    <p className={`text-lg font-bold ${k.c}`}>{k.v}</p>
                    <p className="text-[11px] font-medium text-slate-500">{k.label}</p>
                  </div>
                ))}
              </div>
            </header>

            {peserta.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-300 bg-white px-4 py-14 text-center text-sm text-slate-500">
                Belum ada peserta di jadwal BP ini.
              </div>
            ) : (
              <>
              {/* HP: tabel ringkas (Hadir · Nama · Status absen); klik nama untuk membuka data lain & aksi. */}
              <div className="rounded-md bg-white p-2 shadow-sm ring-1 ring-slate-200/70 sm:p-3 md:hidden">
                <table className="w-full border-separate border-spacing-0 text-left text-[13px]">
                  <thead>
                    <tr className="text-xs font-medium text-slate-500">
                      <th className={`${TH} w-14 rounded-l-lg border-l text-center`}>Hadir</th>
                      <th className={TH}>Nama</th>
                      <th className={`${TH} w-[1%] rounded-r-lg`}>Status absen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {peserta.map((p, i) => {
                      const d = p.pendaftaran;
                      const busy = simpan === p.sesiId || massal;
                      const isHadir = p.kehadiran === "hadir";
                      const isTidak = p.kehadiran === "tidak_hadir";
                      const sedangIsiAlasan = draf[p.sesiId] !== undefined;
                      const alasan = draf[p.sesiId] ?? p.alasanTidakHadir ?? "";
                      const terbuka = buka.has(p.sesiId) || sedangIsiAlasan;
                      const bg = isHadir ? "bg-emerald-50/50" : isTidak ? "bg-rose-50/50" : "bg-white";
                      return (
                        <Fragment key={p.sesiId}>
                          <tr>
                            <td className={`${TD} ${bg} border-l text-center`}>
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={isHadir}
                                aria-label={`Hadir: ${d.nama}`}
                                disabled={busy}
                                onClick={() => (isHadir ? ubah(p, "") : setCatatanUntuk(p))}
                                className={`inline-grid h-7 w-7 place-items-center rounded-md border-2 align-middle transition disabled:opacity-60 ${
                                  isHadir ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                                }`}
                              >
                                {simpan === p.sesiId ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : <Check className="h-4 w-4" strokeWidth={3} />}
                              </button>
                            </td>
                            <td className={`${TD_TANPA_PADDING} ${bg}`}>
                              <button
                                type="button"
                                onClick={() => toggle(p.sesiId)}
                                aria-expanded={terbuka}
                                className="flex w-full items-center gap-2 px-3 py-3 text-left"
                              >
                                <span className="w-5 shrink-0 text-xs text-slate-400">{i + 1}.</span>
                                <span className="min-w-0 flex-1 font-semibold text-slate-900">{d.nama}</span>
                                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${terbuka ? "rotate-180" : ""}`} />
                              </button>
                            </td>
                            <td className={`${TD} ${bg} whitespace-nowrap`}>
                              {isHadir && <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">Hadir BP</span>}
                              {isTidak && <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">Tidak Hadir</span>}
                              {!p.kehadiran && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">Belum diabsen</span>}
                            </td>
                          </tr>

                          {/* Dropdown: data lain + aksi */}
                          {terbuka && (
                            <tr>
                              <td colSpan={3} className="border-b border-l border-r border-slate-200 bg-slate-50/70 px-2.5 py-2.5">
                                {/* Data peserta: label kiri, isi kanan, dipisah garis tipis */}
                                <dl className="divide-y divide-slate-100 rounded-lg bg-white text-xs ring-1 ring-slate-200">
                                  <div className="flex items-center justify-between gap-3 px-3 py-2">
                                    <dt className="shrink-0 text-slate-400">WhatsApp</dt>
                                    <dd className="min-w-0 text-right">
                                      <a href={waLink(d.whatsapp)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700">
                                        <MessageCircle className="h-3.5 w-3.5" /> {d.whatsapp}
                                      </a>
                                    </dd>
                                  </div>
                                  <div className="flex items-center justify-between gap-3 px-3 py-2">
                                    <dt className="shrink-0 text-slate-400">Email</dt>
                                    <dd className="min-w-0 truncate text-right font-medium text-slate-700">{d.email || "-"}</dd>
                                  </div>
                                  <div className="flex items-center justify-between gap-3 px-3 py-2">
                                    <dt className="shrink-0 text-slate-400">Diabsen</dt>
                                    <dd className="text-right font-medium text-slate-700">{p.absenAt ? new Date(p.absenAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "-"}</dd>
                                  </div>
                                  {isTidak && (
                                    <div className="px-3 py-2">
                                      <dt className="text-slate-400">Keterangan tidak hadir</dt>
                                      <dd className="mt-1 font-medium text-slate-700">{p.alasanTidakHadir || <span className="font-normal text-slate-400">Belum diisi</span>}</dd>
                                    </div>
                                  )}
                                </dl>

                                {/* Hasil BP */}
                                {isHadir && (
                                  <div className="mt-2 rounded-lg bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-slate-700">Hasil BP</span>
                                      {isSuhu(p.suhuMinat) ? (
                                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${SUHU_MINAT[p.suhuMinat].tone}`}>
                                          {SUHU_MINAT[p.suhuMinat].ikon} {SUHU_MINAT[p.suhuMinat].label}
                                        </span>
                                      ) : (
                                        <span className="text-slate-400">Belum diisi</span>
                                      )}
                                    </div>
                                    {p.hasilTags.length > 0 && (
                                      <div className="mt-2 flex flex-wrap gap-1">
                                        {p.hasilTags.map((t) => (
                                          <span key={t} className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-600">{t}</span>
                                        ))}
                                      </div>
                                    )}
                                    {p.hasilCatatan && (
                                      <p className="mt-2 whitespace-pre-line rounded-md border-l-2 border-slate-300 bg-slate-50 px-2.5 py-1.5 italic text-slate-600">{p.hasilCatatan}</p>
                                    )}
                                  </div>
                                )}

                                {/* Aksi: tombol rata dua kolom */}
                                {!sedangIsiAlasan && (
                                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                                    <Link href={`/admin/bdk/pendaftar/${d.id}`} className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                                      Detail pendaftar
                                    </Link>
                                    {isHadir && (
                                      <button type="button" disabled={busy} onClick={() => setCatatanUntuk(p)}
                                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-brand-500/30 bg-white px-2 text-xs font-semibold text-brand-600 hover:bg-primary/5 disabled:opacity-60">
                                        <NotebookPen className="h-3.5 w-3.5" /> {p.suhuMinat ? "Ubah catatan" : "Isi catatan BP"}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => setDraf((m) => ({ ...m, [p.sesiId]: m[p.sesiId] ?? p.alasanTidakHadir ?? "" }))}
                                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                                    >
                                      <UserX className="h-3.5 w-3.5" /> {isTidak ? "Ubah keterangan" : "Tidak hadir"}
                                    </button>
                                    {p.kehadiran && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => ubah(p, "")}
                                        title="Batalkan absen"
                                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" /> Reset absen
                                      </button>
                                    )}
                                  </div>
                                )}

                                {/* Isian keterangan tidak hadir */}
                                {sedangIsiAlasan && (
                                  <div className="mt-3 rounded-lg bg-rose-50/70 p-3 ring-1 ring-rose-100">
                                    <label htmlFor={`alasan-m-${p.sesiId}`} className="text-xs font-semibold text-rose-800">
                                      Keterangan kenapa tidak hadir
                                    </label>
                                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                                      {ALASAN_CEPAT.map((a) => (
                                        <button
                                          key={a}
                                          type="button"
                                          onClick={() => setDraf((m) => ({ ...m, [p.sesiId]: a }))}
                                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 transition ${
                                            alasan === a ? "bg-rose-600 text-white ring-rose-600" : "bg-white text-rose-700 ring-rose-200 hover:bg-rose-50"
                                          }`}
                                        >
                                          {a}
                                        </button>
                                      ))}
                                    </div>
                                    <textarea
                                      id={`alasan-m-${p.sesiId}`}
                                      value={alasan}
                                      maxLength={500}
                                      onChange={(e) => setDraf((m) => ({ ...m, [p.sesiId]: e.target.value }))}
                                      placeholder="Tulis keterangan, mis. izin karena sakit / tidak bisa dihubungi..."
                                      className="mt-2 min-h-[64px] w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
                                    />
                                    <div className="mt-2 flex justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDraf((m) => {
                                            const n = { ...m };
                                            delete n[p.sesiId];
                                            return n;
                                          })
                                        }
                                        className="h-8 rounded-lg px-3 text-xs font-semibold text-slate-500 hover:bg-white"
                                      >
                                        Batal
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => ubah(p, "tidak_hadir", alasan)}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                                      >
                                        {simpan === p.sesiId && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Simpan tidak hadir
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Desktop: tabel lengkap semua kolom */}
              <div className="hidden overflow-x-auto rounded-md bg-white p-3 shadow-sm ring-1 ring-slate-200/70 md:block">
                <table className="w-full min-w-[920px] border-separate border-spacing-0 text-left text-[13px]">
                  <thead>
                    <tr className="text-xs font-medium text-slate-500">
                      <th className={`${TH} w-14 rounded-l-lg border-l text-center`}>Hadir</th>
                      <th className={`${TH} w-10`}>#</th>
                      <th className={TH}>Nama</th>
                      <th className={TH}>WhatsApp</th>
                      <th className={TH}>Email</th>
                      <th className={TH}>Status absen</th>
                      <th className={TH}>Hasil BP</th>
                      <th className={TH}>Keterangan</th>
                      <th className={TH}>Diabsen</th>
                      <th className={`${TH} sticky right-0 z-10 rounded-r-lg border-l text-right`}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {peserta.map((p, i) => {
                      const d = p.pendaftaran;
                      const busy = simpan === p.sesiId || massal;
                      const isHadir = p.kehadiran === "hadir";
                      const isTidak = p.kehadiran === "tidak_hadir";
                      const sedangIsiAlasan = draf[p.sesiId] !== undefined;
                      const alasan = draf[p.sesiId] ?? p.alasanTidakHadir ?? "";
                      const bg = isHadir ? "bg-emerald-50/40" : isTidak ? "bg-rose-50/40" : "bg-white";
                      const bgSolid = isHadir ? "bg-[#f3fbf7]" : isTidak ? "bg-[#fef6f7]" : "bg-white"; // kolom sticky harus tidak transparan
                      return (
                        <Fragment key={p.sesiId}>
                          <tr>
                            <td className={`${TDW} ${bg} border-l text-center`}>
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={isHadir}
                                aria-label={`Hadir: ${d.nama}`}
                                disabled={busy}
                                onClick={() => (isHadir ? ubah(p, "") : setCatatanUntuk(p))}
                                className={`inline-grid h-7 w-7 place-items-center rounded-md border-2 align-middle transition disabled:opacity-60 ${
                                  isHadir ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                                }`}
                              >
                                {simpan === p.sesiId ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : <Check className="h-4 w-4" strokeWidth={3} />}
                              </button>
                            </td>
                            <td className={`${TDW} ${bg} text-slate-400`}>{i + 1}</td>
                            <td className={`${TDW} ${bg} font-medium`}>
                              <Link href={`/admin/bdk/pendaftar/${d.id}`} className="text-slate-900 hover:text-brand-600 hover:underline">{d.nama}</Link>
                            </td>
                            <td className={`${TDW} ${bg}`}>
                              <a href={waLink(d.whatsapp)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-slate-600 hover:text-emerald-600">
                                <MessageCircle className="h-3.5 w-3.5" /> {d.whatsapp}
                              </a>
                            </td>
                            <td className={`${TDW} ${bg} max-w-[220px] truncate text-slate-600`} title={d.email}>{d.email || "-"}</td>
                            <td className={`${TDW} ${bg}`}>
                              {isHadir && <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">Hadir BP</span>}
                              {isTidak && <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">Tidak Hadir BP</span>}
                              {!p.kehadiran && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">Belum diabsen</span>}
                            </td>
                            <td className={`${TDW} ${bg} max-w-[260px]`}>
                              {isHadir ? <HasilBpRingkas p={p} /> : <span className="text-xs text-slate-400">-</span>}
                            </td>
                            <td className={`${TDW} ${bg} max-w-[240px] truncate text-xs text-slate-600`} title={p.alasanTidakHadir ?? ""}>
                              {isTidak ? p.alasanTidakHadir || <span className="text-slate-400">Belum diisi</span> : "-"}
                            </td>
                            <td className={`${TDW} ${bg} text-xs text-slate-500`}>
                              {p.absenAt ? new Date(p.absenAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "-"}
                            </td>
                            <td className={`${TDW} ${bgSolid} sticky right-0 z-[1] border-l text-right`}>
                              <div className="flex justify-end gap-1.5">
                                {isHadir && (
                                  <button type="button" disabled={busy} onClick={() => setCatatanUntuk(p)} title="Catatan hasil BP"
                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-500/30 bg-white px-2.5 text-xs font-semibold text-brand-600 hover:bg-primary/5 disabled:opacity-60">
                                    <NotebookPen className="h-3.5 w-3.5" /> Catatan
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setDraf((m) => ({ ...m, [p.sesiId]: m[p.sesiId] ?? p.alasanTidakHadir ?? "" }))}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                                >
                                  <UserX className="h-3.5 w-3.5" /> {isTidak ? "Ubah ket." : "Tidak hadir"}
                                </button>
                                {p.kehadiran && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => ubah(p, "")}
                                    title="Batalkan absen"
                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                          {sedangIsiAlasan && (
                            <tr>
                              <td colSpan={10} className="border-b border-l border-r border-slate-200 bg-rose-50/60 px-3 py-3">
                                <div className="sticky left-0 max-w-2xl">
                                  <label htmlFor={`alasan-d-${p.sesiId}`} className="text-xs font-semibold text-rose-800">
                                    Keterangan kenapa {d.nama} tidak hadir
                                  </label>
                                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                                    {ALASAN_CEPAT.map((a) => (
                                      <button
                                        key={a}
                                        type="button"
                                        onClick={() => setDraf((m) => ({ ...m, [p.sesiId]: a }))}
                                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 transition ${
                                          alasan === a ? "bg-rose-600 text-white ring-rose-600" : "bg-white text-rose-700 ring-rose-200 hover:bg-rose-50"
                                        }`}
                                      >
                                        {a}
                                      </button>
                                    ))}
                                  </div>
                                  <textarea
                                    id={`alasan-d-${p.sesiId}`}
                                    value={alasan}
                                    maxLength={500}
                                    onChange={(e) => setDraf((m) => ({ ...m, [p.sesiId]: e.target.value }))}
                                    placeholder="Tulis keterangan, mis. izin karena sakit / tidak bisa dihubungi..."
                                    className="mt-2 min-h-[64px] w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
                                  />
                                  <div className="mt-2 flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDraf((m) => {
                                          const n = { ...m };
                                          delete n[p.sesiId];
                                          return n;
                                        })
                                      }
                                      className="h-8 rounded-lg px-3 text-xs font-semibold text-slate-500 hover:bg-white"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => ubah(p, "tidak_hadir", alasan)}
                                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                                    >
                                      {simpan === p.sesiId && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Simpan tidak hadir
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </>
        )
      )}
    </div>
  );
}

/** Ringkasan hasil BP di tabel: suhu minat + keterangan cepat (+ catatan bila lengkap). */
function HasilBpRingkas({ p, lengkap }: { p: Peserta; lengkap?: boolean }) {
  if (!isSuhu(p.suhuMinat)) return <span className="text-xs text-slate-400">Belum diisi</span>;
  const s = SUHU_MINAT[p.suhuMinat];
  return (
    <span className="block" title={[p.hasilTags.join(", "), p.hasilCatatan].filter(Boolean).join(" — ")}>
      <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${s.tone}`}>{s.ikon} {s.label}</span>
      {p.hasilTags.length > 0 && (
        <span className={`mt-1 block text-[11px] text-slate-600 ${lengkap ? "" : "truncate"}`}>{p.hasilTags.join(" · ")}</span>
      )}
      {lengkap && p.hasilCatatan && <span className="mt-1 block whitespace-pre-line text-[11px] italic text-slate-500">“{p.hasilCatatan}”</span>}
    </span>
  );
}

/** Popup catatan hasil Business Presentation (muncul saat menandai Hadir BP). */
function ModalHasilBp({ p, busy, onClose, onSimpan }: { p: Peserta; busy: boolean; onClose: () => void; onSimpan: (h: HasilBp) => Promise<void> }) {
  const [suhu, setSuhu] = useState<SuhuMinat | "">(isSuhu(p.suhuMinat) ? p.suhuMinat : "");
  const [tags, setTags] = useState<string[]>(p.hasilTags ?? []);
  const [catatan, setCatatan] = useState(p.hasilCatatan ?? "");
  const [coba, setCoba] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);
  const sudahHadir = p.kehadiran === "hadir";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="hasil-bp-judul"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-md bg-white p-5 shadow-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          setCoba(true);
          if (!suhu) return;
          void onSimpan({ suhu, tags, catatan: catatan.trim() });
        }}
      >
        <button type="button" onClick={onClose} disabled={busy} aria-label="Tutup" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600">{sudahHadir ? "Ubah catatan" : "Tandai Hadir BP"}</p>
        <h2 id="hasil-bp-judul" className="mt-0.5 pr-8 text-base font-bold leading-snug text-slate-900">Catatan hasil Business Presentation dengan {p.pendaftaran.nama}</h2>

        <fieldset className="mt-4">
          <legend className="text-xs font-semibold text-slate-700">Suhu minat <span className="text-rose-500">*</span> <span className="font-normal text-slate-400">(pilih satu)</span></legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {(Object.keys(SUHU_MINAT) as SuhuMinat[]).map((k) => {
              const s = SUHU_MINAT[k];
              const on = suhu === k;
              return (
                <button key={k} type="button" onClick={() => setSuhu(k)} aria-pressed={on}
                  className={`rounded-md px-3 py-2.5 text-left ring-1 transition ${on ? s.aktif : `${s.pilih} hover:bg-slate-50`}`}>
                  <span className="flex items-center justify-between gap-1 text-sm font-bold">
                    <span>{s.ikon} {s.label}</span>
                    {on && <Check className="h-4 w-4" strokeWidth={3} />}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug opacity-80">{s.ket}</span>
                </button>
              );
            })}
          </div>
          {coba && !suhu && <p className="mt-1.5 text-xs text-rose-600">Pilih suhu minat dulu.</p>}
        </fieldset>

        <fieldset className="mt-4">
          <legend className="text-xs font-semibold text-slate-700">Keterangan cepat <span className="font-normal text-slate-400">(boleh lebih dari satu)</span></legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {HASIL_TAGS.map((t) => {
              const on = tags.includes(t);
              return (
                <button key={t} type="button" aria-pressed={on}
                  onClick={() => setTags((l) => (on ? l.filter((x) => x !== t) : [...l, t]))}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${on ? "bg-primary text-white ring-brand-500" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}>
                  {on && "✓ "}{t}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="mt-4 block text-xs font-semibold text-slate-700">
          Catatan <span className="font-normal text-slate-400">(opsional)</span>
          <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={2000} rows={3}
            placeholder="Tulis hal penting dari obrolan, mis. rencana bisnis, kendala, janji follow up…"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20" />
        </label>

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="h-11 flex-1 rounded-full border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50">Batal</button>
          <button type="submit" disabled={busy} className="inline-flex h-11 flex-[2] items-center justify-center gap-2 rounded-full bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {sudahHadir ? "Simpan catatan" : "Simpan & tandai hadir"}
          </button>
        </div>
      </form>
    </div>
  );
}
