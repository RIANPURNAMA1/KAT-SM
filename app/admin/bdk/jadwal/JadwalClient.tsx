"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  History,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Power,
  Trash2,
  Users,
  UserCheck,
  ExternalLink,
  ClipboardCheck,
  Video,
  MapPin,
  Navigation,
  Globe,
  Copy,
  Check,
  Clock,
} from "lucide-react";
import { formatTanggal, STATUS_LABEL } from "@/lib/bdk-ui/jadwal-format";
import { POSISI_OPSI, formatPosisi } from "@/lib/bdk-ui/posisi";
import PesertaDrawer from "./PesertaDrawer";
import ConfirmDialog from "@/components/bdk/ConfirmDialog";

type Slot = {
  id: number;
  kategori: string;
  tanggal: string;
  jam: string;
  kuota: number;
  aktif: boolean;
  terisi: number;
  sisa: number;
  /** Jam BP sudah dimulai: otomatis tertutup, tidak bisa dipilih peserta. */
  selesai?: boolean;
  /** online (Zoom) | offline (tatap muka). */
  metode?: string;
  /** Link Zoom meeting BP untuk slot online (opsional). */
  zoomLink?: string | null;
  lokasiNama?: string | null;
  lokasiAlamat?: string | null;
  mapsLink?: string | null;
};
type Metode = "online" | "offline";
type MetodeForm = { metode: Metode; zoomLink: string; lokasiNama: string; lokasiAlamat: string; mapsLink: string };
const METODE_KOSONG: MetodeForm = { metode: "online", zoomLink: "", lokasiNama: "", lokasiAlamat: "", mapsLink: "" };
const metodeDariSlot = (s: Slot): MetodeForm => ({
  metode: s.metode === "offline" ? "offline" : "online",
  zoomLink: s.zoomLink ?? "",
  lokasiNama: s.lokasiNama ?? "",
  lokasiAlamat: s.lokasiAlamat ?? "",
  mapsLink: s.mapsLink ?? "",
});
const metodePayload = (m: MetodeForm) => ({
  metode: m.metode,
  zoomLink: m.zoomLink.trim(),
  lokasiNama: m.lokasiNama.trim(),
  lokasiAlamat: m.lokasiAlamat.trim(),
  mapsLink: m.mapsLink.trim(),
});
type Peserta = {
  id: number;
  tanggal: string;
  jam: string;
  status: string;
  catatan: string | null;
  /** Kunci kursi "{KAT}_{tanggal}_{jam}_{n}"; null bila jadwal batal/ditolak. */
  slotKey: string | null;
  /** "" = belum diabsen | hadir | tidak_hadir */
  kehadiran: string;
  pendaftaran: {
    id: number;
    nama: string;
    whatsapp: string;
    email: string;
    posisiKonsultasi: string | null;
  };
};
type Waiting = {
  id: number;
  posisi: string | null;
  catatan: string | null;
  status: string;
  createdAt: string;
  pendaftaran: { id: number; nama: string; whatsapp: string; email: string };
};
type Msg = { ok: boolean; text: string } | null;

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
const primary =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60";
const secondary =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";

export default function AdminJadwal() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [peserta, setPeserta] = useState<Peserta[]>([]);
  const [waitinglist, setWaitinglist] = useState<Waiting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const [kategori, setKategori] = useState("A");
  const [tanggal, setTanggal] = useState("");
  const [jam, setJam] = useState("09:00");
  const [kuota, setKuota] = useState(5);
  const [metodeBaru, setMetodeBaru] = useState<MetodeForm>(METODE_KOSONG);
  const [editId, setEditId] = useState<number | null>(null);
  const [editKategori, setEditKategori] = useState("A");
  const [editTanggal, setEditTanggal] = useState("");
  const [editJam, setEditJam] = useState("");
  const [editKuota, setEditKuota] = useState(5);
  const [editMetode, setEditMetode] = useState<MetodeForm>(METODE_KOSONG);
  const [disalin, setDisalin] = useState<number | null>(null);
  const [lihat, setLihat] = useState<number | null>(null);
  const [tab, setTab] = useState<"slot" | "riwayat" | "waiting">("slot");
  const [filterKat, setFilterKat] = useState("semua");
  // Data yang menunggu konfirmasi hapus (dialog kustom, bukan window.confirm).
  const [konfirmasi, setKonfirmasi] = useState<
    { jenis: "slot"; slot: Slot } | { jenis: "peserta"; peserta: Peserta } | null
  >(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([
        fetch("/api/bdk/admin/jadwal/slot", { cache: "no-store" }),
        fetch("/api/bdk/admin/jadwal", { cache: "no-store" }),
        fetch("/api/bdk/admin/waitinglist", { cache: "no-store" }),
      ]);
      const ja = await a.json();
      const jb = await b.json();
      const jc = await c.json();
      if (!a.ok || !b.ok || !c.ok) throw new Error(ja.error || jb.error || jc.error);
      setSlots(ja.data);
      setPeserta(jb.data);
      setWaitinglist(jc.data);
    } catch {
      setMsg({ ok: false, text: "Gagal memuat data jadwal." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/bdk/admin/jadwal/slot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kategori, tanggal, jam, kuota, ...metodePayload(metodeBaru) }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Slot belum tersimpan.");
      setTanggal("");
      // Metode & lokasi dipertahankan agar mudah menambah beberapa slot di tempat yang sama; link Zoom dikosongkan.
      setMetodeBaru((m) => ({ ...m, zoomLink: "" }));
      setMsg({ ok: true, text: "Slot berhasil ditambahkan. Peserta bisa memilih jadwal ini." });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Slot belum tersimpan." });
    } finally {
      setSaving(false);
    }
  }

  function mulaiEdit(s: Slot) {
    setEditId(s.id);
    setEditKategori(s.kategori);
    setEditTanggal(s.tanggal);
    setEditJam(s.jam);
    setEditKuota(s.kuota);
    setEditMetode(metodeDariSlot(s));
    setMsg(null);
  }

  async function simpanEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editId === null) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/bdk/admin/jadwal/slot/${editId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kategori: editKategori,
          tanggal: editTanggal,
          jam: editJam,
          kuota: editKuota,
          ...metodePayload(editMetode),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Perubahan belum tersimpan.");
      setEditId(null);
      setMsg({ ok: true, text: "Slot berhasil diperbarui." });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Perubahan belum tersimpan." });
    } finally {
      setSaving(false);
    }
  }

  async function toggleAktif(s: Slot) {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/bdk/admin/jadwal/slot/${s.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: !s.aktif }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Status belum berubah.");
      setMsg({
        ok: true,
        text: s.aktif ? "Slot dinonaktifkan." : "Slot diaktifkan kembali.",
      });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Status belum berubah." });
    } finally {
      setSaving(false);
    }
  }

  async function hapus(s: Slot) {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/bdk/admin/jadwal/slot/${s.id}`, { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Slot belum dihapus.");
      setMsg({ ok: true, text: "Slot dihapus." });
      setKonfirmasi(null);
      await load();
    } catch (e) {
      setKonfirmasi(null);
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Slot belum dihapus." });
    } finally {
      setSaving(false);
    }
  }

  async function hapusPeserta(p: Peserta) {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/bdk/admin/jadwal/${p.id}`, { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Peserta belum dihapus dari jadwal.");
      setMsg({ ok: true, text: `${p.pendaftaran.nama} dihapus dari jadwal BP.` });
      setKonfirmasi(null);
      await load();
    } catch (e) {
      setKonfirmasi(null);
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Peserta belum dihapus dari jadwal." });
    } finally {
      setSaving(false);
    }
  }

  async function salinZoom(s: Slot) {
    if (!s.zoomLink) return;
    try {
      await navigator.clipboard.writeText(s.zoomLink);
      setDisalin(s.id);
      setTimeout(() => setDisalin((x) => (x === s.id ? null : x)), 1800);
    } catch {
      setMsg({ ok: false, text: "Gagal menyalin link. Salin manual lewat tombol ubah." });
    }
  }

  // Slot yang jam BP-nya sudah dimulai masuk Riwayat; tab utama hanya slot mendatang. Keduanya: tanggal terbaru di atas
  // (API mengurutkan tanggal & jam naik, jadi cukup dibalik).
  const slotMendatang = slots.filter((s) => !s.selesai).reverse();
  const slotRiwayat = slots.filter((s) => s.selesai).reverse();
  const riwayat = tab === "riwayat";
  const slotTampil = (riwayat ? slotRiwayat : slotMendatang).filter(
    (s) => filterKat === "semua" || s.kategori === filterKat,
  );
  // Peserta yang memegang kursi di slot ini (berdasarkan slotKey), sama dengan hitungan "terisi".
  const pesertaSlot = (s: Slot) => {
    const prefix = `${s.kategori}_${s.tanggal}_${s.jam}_`;
    return peserta.filter((p) => p.slotKey?.startsWith(prefix));
  };
  const slotDilihat = lihat === null ? null : slots.find((s) => s.id === lihat) ?? null;
  const tutupDrawer = useCallback(() => {
    setLihat(null);
    setMsg(null);
  }, []);

  const tabs: { key: "slot" | "riwayat" | "waiting"; label: string; icon: typeof CalendarDays; jumlah: number }[] = [
    { key: "slot", label: "Slot jadwal", icon: CalendarDays, jumlah: slotMendatang.length },
    { key: "riwayat", label: "Riwayat", icon: History, jumlah: slotRiwayat.length },
    { key: "waiting", label: "Waitinglist", icon: Users, jumlah: waitinglist.length },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-base font-bold text-slate-900">Jadwal Business Presentation</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Atur slot jadwal tiap kategori A–D. Jadwal yang dipilih peserta langsung dikonfirmasi, dan
            bila semua slot penuh peserta masuk waitinglist.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {/* Shortcut ke Data Pendaftar → Business Presentation → Lihat jadwal (slot yang sudah lewat). */}
          <Link
            href="/admin/bdk/pendaftar?tab=jadwal&waktu=lewat"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-700"
          >
            <UserCheck className="h-4 w-4" /> Peserta yang sudah ikut BP
          </Link>
          {/* Shortcut ke halaman Absensi BP (tandai hadir / tidak hadir per slot). */}
          <Link
            href="/admin/bdk/absensi"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-primary/30 bg-white px-4 text-sm font-semibold text-primary hover:bg-primary/5"
          >
            <ClipboardCheck className="h-4 w-4" /> Absensi BP
          </Link>
        </div>
      </header>

      {msg && (
        <div
          role={msg.ok ? "status" : "alert"}
          className={`sticky top-2 z-30 flex items-start gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium shadow-sm ring-1 ${
            msg.ok
              ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
              : "bg-red-50 text-red-700 ring-red-200"
          }`}
        >
          {msg.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{msg.text}</span>
          <button
            type="button"
            onClick={() => setMsg(null)}
            aria-label="Tutup pesan"
            className="shrink-0 text-xs font-semibold opacity-60 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Tab */}
      <div role="tablist" aria-label="Bagian jadwal" className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1">
        {tabs.map((t) => {
          const aktif = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => setTab(t.key)}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition-colors sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${
                aktif ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <t.icon className="h-4 w-4 shrink-0" />
              <span className="flex min-w-0 items-center gap-1 sm:gap-2">
                <span className="truncate">{t.label}</span>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    aktif ? "bg-primary/10 text-primary" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {t.jumlah}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {(tab === "slot" || riwayat) && (
        <div className="space-y-4">
          {/* Tambah slot */}
          {!riwayat && (
          <form onSubmit={tambah} className="rounded-md bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Plus className="h-4 w-4 text-primary" /> Tambah slot baru
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-[1.4fr_1fr_0.8fr_0.6fr_auto]">
              <label className="col-span-2 block md:col-span-1">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Kategori</span>
                <select required value={kategori} onChange={(e) => setKategori(e.target.value)} className={input}>
                  {POSISI_OPSI.map((o) => (
                    <option key={o.kode} value={o.kode}>
                      {formatPosisi(o.kode)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Tanggal</span>
                <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={input} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Jam (WIB)</span>
                <input type="time" required value={jam} onChange={(e) => setJam(e.target.value)} className={input} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Kuota</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={kuota}
                  onChange={(e) => setKuota(Number(e.target.value))}
                  className={input}
                />
              </label>
              <div className="col-span-2 flex items-end md:col-span-1">
                <button type="submit" disabled={saving} className={`${primary} w-full`}>
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Tambah
                </button>
              </div>
            </div>
            <MetodeFields value={metodeBaru} onChange={setMetodeBaru} className="mt-4" />
            <p className="mt-2 text-[11px] text-slate-500">
              Kuota bawaan 5 peserta per slot. Link Zoom bisa diisi sekarang atau nanti lewat tombol ubah.
            </p>
          </form>
          )}

          {/* Daftar slot */}
          <section className="overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-slate-200/70">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-bold text-slate-900">
                {riwayat ? "Riwayat slot" : "Slot mendatang"}{" "}
                <span className="font-medium text-slate-500">({slotTampil.length})</span>
                {riwayat && (
                  <span className="mt-0.5 block text-xs font-normal text-slate-500">
                    Slot yang jam BP-nya sudah lewat, terbaru di atas.
                  </span>
                )}
              </h2>
              <div className="flex flex-wrap gap-1">
                {["semua", ...POSISI_OPSI.map((o) => o.kode)].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilterKat(k)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                      filterKat === k
                        ? "bg-primary text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {k === "semua" ? "Semua" : k}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="grid h-28 place-items-center">
                <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
              </div>
            ) : slotTampil.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate-500">
                {(riwayat ? slotRiwayat : slotMendatang).length === 0
                  ? riwayat
                    ? "Belum ada slot yang sudah lewat."
                    : "Belum ada slot mendatang. Tambahkan jadwal baru di atas."
                  : "Tidak ada slot di kategori ini."}
              </p>
            ) : (
              <div className="space-y-3 bg-slate-50/60 p-3 sm:p-4">
                {slotTampil.map((s) => {
                  const daftar = pesertaSlot(s);
                  const edit = editId === s.id;
                  const persen = s.kuota > 0 ? Math.min(100, Math.round((s.terisi / s.kuota) * 100)) : 0;
                  const penuh = s.sisa <= 0;
                  const tgl = bagianTanggal(s.tanggal);
                  const status = statusSlot(s);
                  return (
                    <div
                      key={s.id}
                      className={`overflow-hidden rounded-md border bg-white transition-shadow hover:shadow-sm ${
                        edit ? "border-primary/40 ring-2 ring-primary/10" : "border-slate-200"
                      } ${!s.aktif && !edit ? "opacity-75" : ""}`}
                    >
                      {edit ? (
                        <form onSubmit={simpanEdit} className="grid p-4 grid-cols-2 gap-3 md:grid-cols-[1.4fr_1fr_0.8fr_0.6fr_auto]">
                          <select
                            required
                            value={editKategori}
                            onChange={(e) => setEditKategori(e.target.value)}
                            className={`${input} col-span-2 md:col-span-1`}
                          >
                            {POSISI_OPSI.map((o) => (
                              <option key={o.kode} value={o.kode}>
                                {formatPosisi(o.kode)}
                              </option>
                            ))}
                          </select>
                          <input type="date" required value={editTanggal} onChange={(e) => setEditTanggal(e.target.value)} className={input} />
                          <input type="time" required value={editJam} onChange={(e) => setEditJam(e.target.value)} className={input} />
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={editKuota}
                            onChange={(e) => setEditKuota(Number(e.target.value))}
                            className={input}
                          />
                          <MetodeFields
                            value={editMetode}
                            onChange={setEditMetode}
                            className="col-span-2 md:order-last md:col-span-5"
                          />
                          <div className="col-span-2 flex gap-2 md:col-span-1">
                            <button type="submit" disabled={saving} className={primary}>
                              Simpan
                            </button>
                            <button type="button" onClick={() => setEditId(null)} className={secondary}>
                              Batal
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:gap-5">
                            {/* Blok tanggal ala kalender */}
                            <div className="flex items-center gap-4 md:w-[17rem] md:shrink-0">
                              <div
                                className={`w-16 shrink-0 overflow-hidden rounded-lg border text-center ${
                                  s.selesai || !s.aktif ? "border-slate-200" : "border-primary/25"
                                }`}
                              >
                                <p
                                  className={`py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                    s.selesai || !s.aktif ? "bg-slate-100 text-slate-500" : "bg-primary text-white"
                                  }`}
                                >
                                  {tgl.hari}
                                </p>
                                <p className="pt-1 text-2xl font-bold leading-none tabular-nums text-slate-900">{tgl.tanggal}</p>
                                <p className="pb-1.5 pt-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                  {tgl.bulan} {tgl.tahun}
                                </p>
                              </div>
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                                  <span className="tabular-nums">{s.jam}</span> WIB
                                </p>
                                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                                  {s.metode === "offline" ? (
                                    <>
                                      <MapPin className="h-3.5 w-3.5 text-slate-400" /> Tatap muka
                                    </>
                                  ) : (
                                    <>
                                      <Video className="h-3.5 w-3.5 text-slate-400" /> Online via Zoom
                                    </>
                                  )}
                                </p>
                                <p className={`mt-1 flex items-center gap-1.5 text-xs font-medium ${status.teks}`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${status.titik}`} />
                                  {status.label}
                                </p>
                              </div>
                            </div>

                            {/* Kategori */}
                            <div className="min-w-0 md:flex-1 md:border-l md:border-slate-100 md:pl-5">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Kategori</p>
                              <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-slate-900">
                                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-slate-900 text-[11px] font-bold text-white">
                                  {s.kategori}
                                </span>
                                <span className="truncate">{formatPosisi(s.kategori)}</span>
                              </p>
                            </div>

                            {/* Kapasitas */}
                            <div className="md:w-44 md:shrink-0 md:border-l md:border-slate-100 md:pl-5">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Peserta</p>
                                <p className="text-xs text-slate-500">
                                  <span className="text-sm font-bold tabular-nums text-slate-900">{s.terisi}</span>
                                  <span className="tabular-nums"> / {s.kuota}</span>
                                </p>
                              </div>
                              {s.kuota <= 12 ? (
                                <div className="mt-1.5 flex gap-1" aria-hidden="true">
                                  {Array.from({ length: s.kuota }, (_, i) => (
                                    <span
                                      key={i}
                                      className={`h-1.5 flex-1 rounded-full ${
                                        i < s.terisi ? (penuh ? "bg-amber-500" : "bg-primary") : "bg-slate-200"
                                      }`}
                                    />
                                  ))}
                                </div>
                              ) : (
                                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
                                  <div
                                    className={`h-full rounded-full ${penuh ? "bg-amber-500" : "bg-primary"}`}
                                    style={{ width: `${persen}%` }}
                                  />
                                </div>
                              )}
                              <p className={`mt-1 text-[11px] ${penuh ? "font-semibold text-amber-700" : "text-slate-500"}`}>
                                {penuh ? "Kuota penuh" : `${s.sisa} kursi tersedia`}
                              </p>
                            </div>

                            {/* Aksi */}
                            <div className="flex items-center gap-2 md:shrink-0">
                              <button
                                type="button"
                                onClick={() => setLihat(s.id)}
                                aria-haspopup="dialog"
                                className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary md:flex-none"
                              >
                                <Users className="h-3.5 w-3.5" /> Peserta
                                <span className="tabular-nums text-slate-400">{daftar.length}</span>
                              </button>
                              <div className="flex h-9 items-stretch divide-x divide-slate-200 overflow-hidden rounded-lg border border-slate-300 bg-white">
                                <Link
                                  href={`/admin/bdk/pendaftar?tab=jadwal&slot=${s.id}`}
                                  aria-label="Buka peserta slot ini di Data Pendaftar"
                                  title="Buka di Data Pendaftar"
                                  className="inline-flex w-9 items-center justify-center text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => mulaiEdit(s)}
                                  aria-label="Ubah slot"
                                  title="Ubah"
                                  className="inline-flex w-9 items-center justify-center text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleAktif(s)}
                                  disabled={saving}
                                  aria-label={s.aktif ? "Nonaktifkan slot" : "Aktifkan slot"}
                                  title={s.aktif ? "Nonaktifkan" : "Aktifkan"}
                                  className={`inline-flex w-9 items-center justify-center transition-colors hover:bg-slate-50 disabled:opacity-50 ${
                                    s.aktif ? "text-emerald-600" : "text-slate-400 hover:text-slate-900"
                                  }`}
                                >
                                  <Power className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setKonfirmasi({ jenis: "slot", slot: s })}
                                  disabled={saving}
                                  aria-label="Hapus slot"
                                  title="Hapus"
                                  className="inline-flex w-9 items-center justify-center text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Info pelaksanaan: Zoom / lokasi */}
                          <div className="flex min-h-[2.5rem] flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-xs">
                            {s.metode === "offline" ? (
                              <>
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="min-w-0 flex-1 text-slate-700">
                                  <span className="font-semibold">{s.lokasiNama || "Lokasi belum diisi"}</span>
                                  {s.lokasiAlamat && <span className="text-slate-500"> · {s.lokasiAlamat}</span>}
                                </span>
                                {s.mapsLink && (
                                  <a
                                    href={s.mapsLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline"
                                  >
                                    <Navigation className="h-3.5 w-3.5" /> Buka Maps
                                  </a>
                                )}
                              </>
                            ) : s.zoomLink ? (
                              <>
                                <Video className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <a
                                  href={s.zoomLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={s.zoomLink}
                                  className="min-w-0 flex-1 truncate font-medium text-primary hover:underline"
                                >
                                  {s.zoomLink.replace(/^https?:\/\//, "")}
                                </a>
                                <button
                                  type="button"
                                  onClick={() => salinZoom(s)}
                                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-600 hover:text-slate-900"
                                >
                                  {disalin === s.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                                  {disalin === s.id ? "Tersalin" : "Salin link"}
                                </button>
                              </>
                            ) : (
                              <>
                                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                                <span className="flex-1 text-slate-600">Link Zoom belum diisi</span>
                                <button
                                  type="button"
                                  onClick={() => mulaiEdit(s)}
                                  className="shrink-0 font-semibold text-primary hover:underline"
                                >
                                  Tambahkan link
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <p className="px-1 text-xs leading-5 text-slate-500">
            Slot yang sudah dipakai peserta tidak bisa dihapus atau dipindah kategorinya, nonaktifkan
            saja agar tidak bisa dipilih. Kuota tidak boleh lebih kecil dari jumlah peserta yang sudah
            terdaftar.
          </p>
        </div>
      )}

      {tab === "waiting" && (
        <section className="overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-slate-200/70">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-bold text-slate-900">Waitinglist</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Peserta yang masuk di sini karena semua slot kategorinya penuh.
            </p>
          </div>
          {waitinglist.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">Belum ada peserta di waitinglist.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {waitinglist.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{w.pendaftaran.nama}</p>
                    <p className="text-xs text-slate-500">
                      {w.pendaftaran.whatsapp} · {w.pendaftaran.email}
                    </p>
                    {w.catatan && <p className="mt-0.5 text-xs text-slate-600">Catatan: {w.catatan}</p>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {w.posisi && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        Kategori {w.posisi}
                      </span>
                    )}
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                      {w.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {slotDilihat && (
        <PesertaDrawer
          slot={slotDilihat}
          daftar={pesertaSlot(slotDilihat)}
          saving={saving}
          msg={msg}
          onTutupMsg={() => setMsg(null)}
          kunciEsc={konfirmasi !== null}
          onClose={tutupDrawer}
          onHapus={(p) => setKonfirmasi({ jenis: "peserta", peserta: p })}
          onTambahSelesai={async (m) => {
            setMsg(m);
            if (m.ok) await load();
          }}
        />
      )}

      <ConfirmDialog
        open={konfirmasi !== null}
        loading={saving}
        title={konfirmasi?.jenis === "peserta" ? "Hapus peserta dari jadwal?" : "Hapus slot jadwal?"}
        description={
          konfirmasi?.jenis === "peserta"
            ? "Kursinya akan kosong lagi dan peserta bisa dijadwalkan ulang. Data pendaftarnya tidak ikut terhapus."
            : "Slot ini tidak bisa dipilih peserta lagi. Tindakan ini tidak bisa dibatalkan."
        }
        detail={
          konfirmasi?.jenis === "peserta" ? (
            <>
              {konfirmasi.peserta.pendaftaran.nama}
              <span className="mt-0.5 block text-xs font-medium text-slate-500">
                {formatTanggal(konfirmasi.peserta.tanggal, false)} · {konfirmasi.peserta.jam} WIB
              </span>
            </>
          ) : konfirmasi?.jenis === "slot" ? (
            <>
              Kategori {konfirmasi.slot.kategori}
              <span className="mt-0.5 block text-xs font-medium text-slate-500">
                {formatTanggal(konfirmasi.slot.tanggal, false)} · {konfirmasi.slot.jam} WIB
              </span>
            </>
          ) : null
        }
        confirmLabel={konfirmasi?.jenis === "peserta" ? "Ya, hapus" : "Hapus slot"}
        onCancel={() => setKonfirmasi(null)}
        onConfirm={() => {
          if (konfirmasi?.jenis === "peserta") hapusPeserta(konfirmasi.peserta);
          else if (konfirmasi?.jenis === "slot") hapus(konfirmasi.slot);
        }}
      />
    </div>
  );
}

/** "2026-12-25" → potongan untuk blok tanggal ala kalender (zona UTC agar tidak bergeser hari). */
function bagianTanggal(tanggal: string) {
  const d = new Date(`${tanggal}T00:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("id-ID", { timeZone: "UTC", ...o });
  return {
    hari: f({ weekday: "short" }).replace(".", ""),
    tanggal: f({ day: "numeric" }),
    bulan: f({ month: "short" }).replace(".", ""),
    tahun: f({ year: "2-digit" }),
  };
}

/** Status slot + jarak hari ke pelaksanaan (dihitung dengan tanggal WIB). */
function statusSlot(s: Slot): { label: string; teks: string; titik: string } {
  if (s.selesai) return { label: "Selesai", teks: "text-slate-500", titik: "bg-slate-400" };
  if (!s.aktif) return { label: "Nonaktif", teks: "text-slate-500", titik: "bg-slate-300" };
  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const selisih = Math.round(
    (Date.parse(`${s.tanggal}T00:00:00Z`) - Date.parse(`${hariIni}T00:00:00Z`)) / 86_400_000,
  );
  const kapan = selisih <= 0 ? "hari ini" : selisih === 1 ? "besok" : `${selisih} hari lagi`;
  return { label: `Aktif · ${kapan}`, teks: "text-emerald-700", titik: "bg-emerald-500" };
}

/** Pilihan metode BP (Online / Offline) beserta isian yang menyesuaikan: link Zoom atau lokasi tatap muka. */
function MetodeFields({
  value,
  onChange,
  className = "",
}: {
  value: MetodeForm;
  onChange: (v: MetodeForm) => void;
  className?: string;
}) {
  const set = (patch: Partial<MetodeForm>) => onChange({ ...value, ...patch });
  const opsi: { key: Metode; label: string; ket: string; icon: typeof Video; aktif: string }[] = [
    { key: "online", label: "Online", ket: "Via Zoom meeting", icon: Globe, aktif: "border-[#2D8CFF] bg-[#2D8CFF]/5 text-[#1a6fd6] ring-2 ring-[#2D8CFF]/15" },
    { key: "offline", label: "Offline", ket: "Tatap muka di lokasi", icon: MapPin, aktif: "border-orange-400 bg-orange-50 text-orange-700 ring-2 ring-orange-400/15" },
  ];
  return (
    <div className={className}>
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">Metode BP</span>
      <div role="radiogroup" aria-label="Metode BP" className="grid grid-cols-2 gap-2 sm:max-w-md">
        {opsi.map((o) => {
          const on = value.metode === o.key;
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set({ metode: o.key })}
              className={`flex items-center gap-2.5 rounded-md border px-3 py-2.5 text-left transition-all ${
                on ? o.aktif : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${on ? "bg-white shadow-sm" : "bg-slate-100"}`}>
                <o.icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-sm font-bold">{o.label}</span>
                <span className={`block truncate text-[11px] ${on ? "opacity-80" : "text-slate-400"}`}>{o.ket}</span>
              </span>
            </button>
          );
        })}
      </div>

      {value.metode === "online" ? (
        <label className="mt-3 block">
          <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Video className="h-3.5 w-3.5 text-[#2D8CFF]" /> Link Zoom <span className="font-normal text-slate-400">(opsional)</span>
          </span>
          <input
            type="url"
            inputMode="url"
            value={value.zoomLink}
            onChange={(e) => set({ zoomLink: e.target.value })}
            placeholder="https://us06web.zoom.us/j/1234567890?pwd=..."
            className={input}
          />
        </label>
      ) : (
        <div className="mt-3 grid gap-3 rounded-md border border-orange-100 bg-orange-50/40 p-3 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Nama tempat <span className="text-red-500">*</span>
            </span>
            <input
              required
              maxLength={150}
              value={value.lokasiNama}
              onChange={(e) => set({ lokasiNama: e.target.value })}
              placeholder="Mis. Kantor Mendunia Bekasi, Ruang Meeting Lt. 2"
              className={input}
            />
          </label>
          <label className="block">
            <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Navigation className="h-3.5 w-3.5 text-orange-600" /> Link Google Maps <span className="font-normal text-slate-400">(opsional)</span>
            </span>
            <input
              type="url"
              inputMode="url"
              value={value.mapsLink}
              onChange={(e) => set({ mapsLink: e.target.value })}
              placeholder="https://maps.app.goo.gl/..."
              className={input}
            />
          </label>
          <label className="block md:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-slate-600">
              Alamat lengkap <span className="text-red-500">*</span>
            </span>
            <textarea
              required
              rows={2}
              maxLength={500}
              value={value.lokasiAlamat}
              onChange={(e) => set({ lokasiAlamat: e.target.value })}
              placeholder="Jl. ..., Kel. ..., Kec. ..., Kota/Kabupaten, Provinsi"
              className={`${input} resize-y`}
            />
          </label>
        </div>
      )}
    </div>
  );
}