"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Pencil,
  Plus,
  Power,
  Trash2,
  Users,
  UserCheck,
  ExternalLink,
  ClipboardCheck,
} from "lucide-react";
import { formatTanggal, STATUS_LABEL } from "@/lib/bdk-ui/jadwal-format";
import { POSISI_OPSI, formatPosisi } from "@/lib/bdk-ui/posisi";
import TambahPeserta from "./TambahPeserta";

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
};
type Peserta = {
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
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";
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
  const [editId, setEditId] = useState<number | null>(null);
  const [editKategori, setEditKategori] = useState("A");
  const [editTanggal, setEditTanggal] = useState("");
  const [editJam, setEditJam] = useState("");
  const [editKuota, setEditKuota] = useState(5);
  const [lihat, setLihat] = useState<number | null>(null);
  const [tab, setTab] = useState<"slot" | "waiting">("slot");
  const [filterKat, setFilterKat] = useState("semua");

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
        body: JSON.stringify({ kategori, tanggal, jam, kuota }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Slot belum tersimpan.");
      setTanggal("");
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
    if (!confirm(`Hapus slot ${formatTanggal(s.tanggal, false)} pukul ${s.jam}?`)) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/bdk/admin/jadwal/slot/${s.id}`, { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Slot belum dihapus.");
      setMsg({ ok: true, text: "Slot dihapus." });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Slot belum dihapus." });
    } finally {
      setSaving(false);
    }
  }

  const slotTampil = slots.filter((s) => filterKat === "semua" || s.kategori === filterKat);
  const tabs: { key: "slot" | "waiting"; label: string; icon: typeof CalendarDays; jumlah: number }[] = [
    { key: "slot", label: "Slot jadwal", icon: CalendarDays, jumlah: slots.length },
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
            className="inline-flex h-10 items-center gap-2 rounded-full border border-brand-500/30 bg-white px-4 text-sm font-semibold text-brand-600 hover:bg-primary/5"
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
      <div role="tablist" aria-label="Bagian jadwal" className="flex gap-1 rounded-md bg-slate-100 p-1">
        {tabs.map((t) => {
          const aktif = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => setTab(t.key)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                aktif ? "bg-white text-brand-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  aktif ? "bg-brand-50 text-brand-600" : "bg-slate-200 text-slate-600"
                }`}
              >
                {t.jumlah}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "slot" && (
        <div className="space-y-4">
          {/* Tambah slot */}
          <form onSubmit={tambah} className="rounded-md bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Plus className="h-4 w-4 text-brand-600" /> Tambah slot baru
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
            <p className="mt-2 text-[11px] text-slate-500">Kuota bawaan 5 peserta per slot.</p>
          </form>

          {/* Daftar slot */}
          <section className="overflow-hidden rounded-md border border-white/80 bg-white/85 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-bold text-slate-900">
                Slot tersedia <span className="font-medium text-slate-500">({slotTampil.length})</span>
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
                {slots.length === 0 ? "Belum ada slot. Tambahkan jadwal pertama di atas." : "Tidak ada slot di kategori ini."}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {slotTampil.map((s) => {
                  const daftar = peserta.filter(
                    (p) =>
                      p.tanggal === s.tanggal &&
                      p.jam === s.jam &&
                      (p.pendaftaran.posisiKonsultasi ?? "A") === s.kategori,
                  );
                  const edit = editId === s.id;
                  const persen = s.kuota > 0 ? Math.min(100, Math.round((s.terisi / s.kuota) * 100)) : 0;
                  const penuh = s.sisa <= 0;
                  return (
                    <div key={s.id} className={`p-4 ${s.aktif ? "" : "bg-slate-50/60"}`}>
                      {edit ? (
                        <form onSubmit={simpanEdit} className="grid grid-cols-2 gap-3 md:grid-cols-[1.4fr_1fr_0.8fr_0.6fr_auto]">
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
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                            <span
                              title={formatPosisi(s.kategori)}
                              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-sm font-bold text-brand-600"
                            >
                              {s.kategori}
                            </span>

                            <div className="min-w-[10rem] flex-1">
                              <p className="text-sm font-semibold text-slate-900">
                                {formatTanggal(s.tanggal)} · {s.jam} WIB
                              </p>
                              <div className="mt-1.5 flex items-center gap-2">
                                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className={`h-full rounded-full ${penuh ? "bg-amber-500" : "bg-emerald-500"}`}
                                    style={{ width: `${persen}%` }}
                                  />
                                </div>
                                <span className="text-xs text-slate-500">
                                  <b className="text-slate-700">{s.terisi}</b>/{s.kuota} terisi
                                  {penuh && <span className="ml-1 font-semibold text-amber-700">· Penuh</span>}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                s.selesai ? "bg-slate-100 text-slate-500" : s.aktif ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"
                              }`}
                              title={s.selesai ? "Jam BP sudah dimulai — otomatis tertutup untuk peserta" : undefined}
                            >
                              {s.selesai ? "Selesai" : s.aktif ? "Aktif" : "Nonaktif"}
                            </span>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setLihat(lihat === s.id ? null : s.id)}
                                className={secondary}
                                aria-expanded={lihat === s.id}
                              >
                                <Users className="h-3.5 w-3.5" /> Peserta
                                <ChevronDown
                                  className={`h-3.5 w-3.5 transition-transform ${lihat === s.id ? "rotate-180" : ""}`}
                                />
                              </button>
                              <Link
                                href={`/admin/bdk/pendaftar?tab=jadwal&slot=${s.id}`}
                                aria-label="Buka peserta slot ini di Data Pendaftar"
                                title="Buka di Data Pendaftar"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                              <button
                                onClick={() => mulaiEdit(s)}
                                aria-label="Ubah slot"
                                title="Ubah"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => toggleAktif(s)}
                                disabled={saving}
                                aria-label={s.aktif ? "Nonaktifkan slot" : "Aktifkan slot"}
                                title={s.aktif ? "Nonaktifkan" : "Aktifkan"}
                                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors disabled:opacity-50 ${
                                  s.aktif
                                    ? "text-emerald-600 hover:bg-emerald-50"
                                    : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                }`}
                              >
                                <Power className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => hapus(s)}
                                disabled={saving}
                                aria-label="Hapus slot"
                                title="Hapus"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {lihat === s.id && (
                            <div className="mt-3 rounded-lg bg-slate-50 p-3">
                              {daftar.length === 0 ? (
                                <p className="text-sm text-slate-500">Belum ada peserta di slot ini.</p>
                              ) : (
                                <ul className="divide-y divide-slate-200">
                                  {daftar.map((p) => (
                                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                                      <div className="min-w-0">
                                        <p className="text-sm font-medium text-slate-900">{p.pendaftaran.nama}</p>
                                        <p className="text-xs text-slate-500">
                                          {p.pendaftaran.whatsapp} · {p.pendaftaran.email}
                                        </p>
                                        {p.catatan && <p className="mt-0.5 text-xs text-slate-600">Catatan: {p.catatan}</p>}
                                      </div>
                                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                        {STATUS_LABEL[p.status]?.label ?? p.status}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {s.aktif && (
                                <TambahPeserta
                                  slotId={s.id}
                                  sisa={s.sisa}
                                  onSelesai={async (m) => {
                                    setMsg(m);
                                    if (m.ok) await load();
                                  }}
                                />
                              )}
                            </div>
                          )}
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
        <section className="overflow-hidden rounded-md border border-white/80 bg-white/85 shadow-card">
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
    </div>
  );
}
