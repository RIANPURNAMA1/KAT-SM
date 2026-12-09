"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Loader2,
  Pencil,
  Plus,
  Power,
  Ticket,
  Trash2,
  Users,
} from "lucide-react";

type Kupon = {
  id: number;
  kode: string;
  kuota: number;
  terpakai: number;
  aktif: boolean;
  berlakuSampai: string | null;
  catatan: string | null;
  createdAt: string;
};

type Pemakai = {
  id: number;
  createdAt: string;
  pendaftaran: { id: number; nama: string; email: string; whatsapp: string };
};

type Tab = "daftar" | "buat";
type Filter = "semua" | "Aktif" | "Habis" | "Kedaluwarsa" | "Nonaktif";
type Msg = { ok: boolean; text: string } | null;

const input =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";
const primary =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-[#00438a] disabled:cursor-not-allowed disabled:opacity-60";
const secondary =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";
const ikon =
  "inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40";

const waktu = (v: string) =>
  new Date(v).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

const tanggalWib = (v: string) =>
  new Date(v).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });

// Nilai <input type="date"> (WIB) dari timestamp.
const keInputDate = (v: string | null) =>
  v ? new Date(v).toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }) : "";

function statusKupon(k: Kupon): { label: Exclude<Filter, "semua">; cls: string } {
  if (!k.aktif) return { label: "Nonaktif", cls: "bg-slate-100 text-slate-600" };
  if (k.berlakuSampai && new Date(k.berlakuSampai) < new Date())
    return { label: "Kedaluwarsa", cls: "bg-rose-50 text-rose-600" };
  if (k.terpakai >= k.kuota) return { label: "Habis", cls: "bg-amber-50 text-amber-700" };
  return { label: "Aktif", cls: "bg-emerald-50 text-emerald-700" };
}

export default function KuponPage() {
  const [list, setList] = useState<Kupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [tab, setTab] = useState<Tab>("daftar");
  const [filter, setFilter] = useState<Filter>("semua");
  const [disalin, setDisalin] = useState<number | null>(null);

  const [kode, setKode] = useState("");
  const [kuota, setKuota] = useState("10");
  const [berlaku, setBerlaku] = useState("");
  const [catatan, setCatatan] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [buka, setBuka] = useState<number | null>(null);
  const [pemakai, setPemakai] = useState<Pemakai[] | null>(null);
  const [edit, setEdit] = useState<number | null>(null);
  const [editKuota, setEditKuota] = useState("");
  const [editBerlaku, setEditBerlaku] = useState("");
  const [editCatatan, setEditCatatan] = useState("");

  const muat = useCallback(async () => {
    try {
      const res = await fetch("/api/bdk/admin/kupon", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error();
      setList(json.data);
      setError("");
    } catch {
      setError("Gagal memuat kupon.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  // Pesan sukses hilang sendiri; pesan gagal tetap sampai ditutup.
  useEffect(() => {
    if (!msg?.ok) return;
    const t = window.setTimeout(() => setMsg(null), 4000);
    return () => window.clearTimeout(t);
  }, [msg]);

  async function buat(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const res = await fetch("/api/bdk/admin/kupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kode, kuota: Number(kuota), berlakuSampai: berlaku, catatan }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || "Gagal membuat kupon.");
      setKode("");
      setCatatan("");
      setBerlaku("");
      await muat();
      setTab("daftar");
      setFilter("semua");
      setMsg({ ok: true, text: "Kupon berhasil dibuat." });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal membuat kupon.");
    } finally {
      setSaving(false);
    }
  }

  async function ubah(id: number, body: object, pesan?: string) {
    const res = await fetch(`/api/bdk/admin/kupon/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      setMsg({ ok: false, text: json.error || "Gagal menyimpan perubahan." });
      return false;
    }
    await muat();
    if (pesan) setMsg({ ok: true, text: pesan });
    return true;
  }

  async function hapus(k: Kupon) {
    if (!confirm(`Hapus kupon ${k.kode}?`)) return;
    const res = await fetch(`/api/bdk/admin/kupon/${k.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) setMsg({ ok: false, text: json.error || "Gagal menghapus kupon." });
    else {
      await muat();
      setMsg({ ok: true, text: `Kupon ${k.kode} dihapus.` });
    }
  }

  async function salin(k: Kupon) {
    try {
      await navigator.clipboard.writeText(k.kode);
      setDisalin(k.id);
      window.setTimeout(() => setDisalin((v) => (v === k.id ? null : v)), 1500);
    } catch {
      setMsg({ ok: false, text: "Gagal menyalin kode." });
    }
  }

  async function togglePemakai(id: number) {
    if (buka === id) {
      setBuka(null);
      return;
    }
    setBuka(id);
    setPemakai(null);
    try {
      const res = await fetch(`/api/bdk/admin/kupon/${id}`, { cache: "no-store" });
      const json = await res.json();
      setPemakai(res.ok && json.success ? json.data : []);
    } catch {
      setPemakai([]);
    }
  }

  function mulaiEdit(k: Kupon) {
    setEdit(k.id);
    setEditKuota(String(k.kuota));
    setEditBerlaku(keInputDate(k.berlakuSampai));
    setEditCatatan(k.catatan ?? "");
  }

  async function simpanEdit(id: number) {
    const ok = await ubah(
      id,
      { kuota: Number(editKuota), berlakuSampai: editBerlaku, catatan: editCatatan },
      "Kupon diperbarui.",
    );
    if (ok) setEdit(null);
  }

  const tampil = list.filter((k) => filter === "semua" || statusKupon(k).label === filter);
  const filters: Filter[] = ["semua", "Aktif", "Habis", "Kedaluwarsa", "Nonaktif"];
  const jumlahAktif = list.filter((k) => statusKupon(k).label === "Aktif").length;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
          <Ticket className="h-[18px] w-[18px]" />
        </span>
        <div>
          <h1 className="text-base font-bold text-slate-900">Kupon Aktivasi</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Peserta yang memasukkan kupon valid langsung aktif tanpa transfer.
          </p>
        </div>
      </header>

      {msg && (
        <div
          role={msg.ok ? "status" : "alert"}
          className={`sticky top-2 z-30 flex items-start gap-2 rounded-md px-3.5 py-2.5 text-sm font-medium shadow-sm ring-1 ${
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
            className="shrink-0 text-xs font-semibold opacity-60 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Tab */}
      <div role="tablist" aria-label="Bagian kupon" className="flex gap-1 rounded-md bg-slate-100 p-1">
        {(
          [
            ["daftar", Ticket, "Daftar kupon", `${jumlahAktif}/${list.length} aktif`],
            ["buat", Plus, "Buat kupon baru", ""],
          ] as [Tab, typeof Ticket, string, string][]
        ).map(([key, Icon, label, info]) => {
          const aktif = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => setTab(key)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                aktif ? "bg-white text-brand-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {info && !loading && (
                <span
                  className={`hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold sm:inline ${
                    aktif ? "bg-brand-50 text-brand-600" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {info}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ---------- Tab: Buat kupon ---------- */}
      {tab === "buat" && (
        <form onSubmit={buat} className="rounded-md bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <h2 className="text-sm font-bold text-slate-900">Buat kupon baru</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Kosongkan kode agar dibuat otomatis. Kuota adalah berapa kali kupon bisa dipakai.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-600">
              Kode
              <input
                value={kode}
                onChange={(e) => setKode(e.target.value.toUpperCase())}
                maxLength={40}
                placeholder="mis. KOREA2026 (kosong = otomatis)"
                className={`${input} mt-1 font-mono uppercase`}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Kuota
              <input
                type="number"
                min={1}
                value={kuota}
                onChange={(e) => setKuota(e.target.value)}
                required
                className={`${input} mt-1`}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Berlaku sampai <span className="font-normal text-slate-400">(opsional)</span>
              <input
                type="date"
                value={berlaku}
                onChange={(e) => setBerlaku(e.target.value)}
                className={`${input} mt-1`}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Catatan <span className="font-normal text-slate-400">(opsional)</span>
              <input
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                maxLength={255}
                placeholder="mis. Peserta seminar Cianjur"
                className={`${input} mt-1`}
              />
            </label>
          </div>

          {formError && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {formError}
            </p>
          )}

          <div className="mt-4 flex justify-end">
            <button type="submit" disabled={saving} className={primary}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Buat kupon
            </button>
          </div>
        </form>
      )}

      {/* ---------- Tab: Daftar kupon ---------- */}
      {tab === "daftar" && (
        <section className="overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-slate-200/70">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-bold text-slate-900">
              Kupon <span className="font-medium text-slate-500">({tampil.length})</span>
            </h2>
            <div className="flex flex-wrap gap-1">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                    filter === f ? "bg-primary text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {f === "semua" ? "Semua" : f}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-14">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : error ? (
            <p className="py-14 text-center text-sm text-red-600">{error}</p>
          ) : tampil.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm text-slate-500">
                {list.length === 0 ? "Belum ada kupon." : "Tidak ada kupon dengan status ini."}
              </p>
              {list.length === 0 && (
                <button type="button" onClick={() => setTab("buat")} className={`${primary} mt-3`}>
                  <Plus className="h-3.5 w-3.5" /> Buat kupon pertama
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {tampil.map((k) => {
                const st = statusKupon(k);
                const sisa = Math.max(0, k.kuota - k.terpakai);
                const persen = k.kuota > 0 ? Math.min(100, (k.terpakai / k.kuota) * 100) : 0;
                const sedangEdit = edit === k.id;
                return (
                  <li key={k.id} className={`p-4 ${k.aktif ? "" : "bg-slate-50/60"}`}>
                    {sedangEdit ? (
                      <div>
                        <p className="mb-3 font-mono text-sm font-bold text-slate-900">{k.kode}</p>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <label className="block text-xs font-semibold text-slate-600">
                            Kuota
                            <input
                              type="number"
                              min={Math.max(1, k.terpakai)}
                              value={editKuota}
                              onChange={(e) => setEditKuota(e.target.value)}
                              className={`${input} mt-1`}
                            />
                          </label>
                          <label className="block text-xs font-semibold text-slate-600">
                            Berlaku sampai
                            <input
                              type="date"
                              value={editBerlaku}
                              onChange={(e) => setEditBerlaku(e.target.value)}
                              className={`${input} mt-1`}
                            />
                          </label>
                          <label className="block text-xs font-semibold text-slate-600">
                            Catatan
                            <input
                              value={editCatatan}
                              onChange={(e) => setEditCatatan(e.target.value)}
                              maxLength={255}
                              className={`${input} mt-1`}
                            />
                          </label>
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          Kuota minimal sama dengan jumlah yang sudah memakai ({k.terpakai}).
                        </p>
                        <div className="mt-3 flex gap-2">
                          <button onClick={() => simpanEdit(k.id)} className={primary}>
                            Simpan
                          </button>
                          <button onClick={() => setEdit(null)} className={secondary}>
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                          <div className="min-w-[11rem] flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-bold text-slate-900">{k.kode}</span>
                              <button
                                type="button"
                                onClick={() => salin(k)}
                                aria-label={`Salin kode ${k.kode}`}
                                title="Salin kode"
                                className="grid h-6 w-6 place-items-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              >
                                {disalin === k.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}>
                                {st.label}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {k.berlakuSampai ? `Berlaku sampai ${tanggalWib(k.berlakuSampai)}` : "Tanpa batas waktu"}
                              {k.catatan && <span className="text-slate-400"> · {k.catatan}</span>}
                            </p>
                          </div>

                          <div className="w-40">
                            <p className="text-xs text-slate-500">
                              <b className="text-sm text-slate-800">{k.terpakai}</b> / {k.kuota} dipakai
                              <span className="text-slate-400"> · sisa {sisa}</span>
                            </p>
                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className={`h-full rounded-full ${sisa === 0 ? "bg-amber-500" : "bg-primary"}`}
                                style={{ width: `${persen}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => togglePemakai(k.id)}
                              className={secondary}
                              aria-expanded={buka === k.id}
                            >
                              <Users className="h-3.5 w-3.5" /> Riwayat
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform ${buka === k.id ? "rotate-180" : ""}`}
                              />
                            </button>
                            <button
                              onClick={() => mulaiEdit(k)}
                              aria-label="Ubah kupon"
                              title="Ubah"
                              className={ikon}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() =>
                                ubah(k.id, { aktif: !k.aktif }, k.aktif ? "Kupon dinonaktifkan." : "Kupon diaktifkan.")
                              }
                              aria-label={k.aktif ? "Nonaktifkan kupon" : "Aktifkan kupon"}
                              title={k.aktif ? "Nonaktifkan" : "Aktifkan"}
                              className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                                k.aktif
                                  ? "text-emerald-600 hover:bg-emerald-50"
                                  : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              }`}
                            >
                              <Power className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => hapus(k)}
                              disabled={k.terpakai > 0}
                              title={k.terpakai > 0 ? "Sudah dipakai, nonaktifkan saja" : "Hapus"}
                              aria-label="Hapus kupon"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-red-500 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {buka === k.id && (
                          <div className="mt-3 rounded-md bg-slate-50 p-3">
                            {pemakai === null ? (
                              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                            ) : pemakai.length === 0 ? (
                              <p className="text-xs text-slate-500">Belum ada yang memakai kupon ini.</p>
                            ) : (
                              <ul className="divide-y divide-slate-200 text-xs">
                                {pemakai.map((m) => (
                                  <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-0.5 py-1.5">
                                    <span className="font-medium text-slate-800">{m.pendaftaran.nama}</span>
                                    <span className="text-slate-500">{m.pendaftaran.email}</span>
                                    <span className="text-slate-500">{m.pendaftaran.whatsapp}</span>
                                    <span className="ml-auto text-slate-400">{waktu(m.createdAt)}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
