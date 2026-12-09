"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bug,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  Inbox,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  MessagesSquare,
  Search,
  Send,
  Settings2,
  Trash2,
  Wrench,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import ConfirmDialog from "@/components/bdk/ConfirmDialog";
import { FITUR_DOKUMENTASI, MENU_DOKUMENTASI, fiturBaru, type FiturDoc } from "@/lib/bdk-ui/dokumentasi-fitur";
import {
  LABEL_JENIS,
  LABEL_PRIORITAS,
  LABEL_STATUS,
  MAKS_CATATAN,
  MAKS_JUDUL,
  PRIORITAS_PERMINTAAN,
  STATUS_PERMINTAAN,
  ringkasDeskripsi,
  type JenisPermintaan,
  type PrioritasPermintaan,
  type StatusPermintaan,
} from "@/lib/bdk-ui/permintaan-fitur";

// Editor memuat library besar & hanya jalan di browser, jadi dimuat saat dibutuhkan.
const EditorDeskripsi = dynamic(() => import("@/components/bdk/EditorDeskripsi"), {
  ssr: false,
  loading: () => (
    <div className="flex h-32 items-center justify-center text-xs text-slate-400">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Memuat editor…
    </div>
  ),
});

type Permintaan = {
  id: number;
  jenis: JenisPermintaan;
  menu: string;
  fitur: string;
  judul: string;
  deskripsi: string;
  prioritas: PrioritasPermintaan;
  status: StatusPermintaan;
  catatanDeveloper: string;
  pengaju: string;
  helpdeskKode: string | null;
  helpdeskUrl: string;
  selesaiAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type RiwayatItem = {
  kunci: string;
  tanggal: string;
  judul: string;
  jenis?: JenisPermintaan;
  status?: StatusPermintaan;
  catatan?: string;
};

type Balasan = { dari: "agen" | "pengaju"; oleh: string; teks: string; waktu: string };
type Tab = "fitur" | "permintaan";
type Msg = { ok: boolean; text: string } | null;

const PER_HALAMAN = 10;
const DUA_MINGGU = 14 * 86400000;

const field =
  "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";
const lbl = "mb-1.5 block text-sm font-semibold text-slate-800";
const btnPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60";
const btnGhost =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50";

// ─── Arti status & jenis dalam bahasa sederhana ───
const STATUS_INFO: Record<StatusPermintaan, { label: string; arti: string; cls: string; icon: LucideIcon }> = {
  baru: { label: "Menunggu", arti: "Sudah terkirim, menunggu dicek tim developer.", cls: "bg-sky-50 text-sky-700 ring-sky-200", icon: Clock },
  diproses: { label: "Sedang dikerjakan", arti: "Tim developer sedang mengerjakan permintaan ini.", cls: "bg-amber-50 text-amber-700 ring-amber-200", icon: Wrench },
  selesai: { label: "Selesai", arti: "Sudah selesai dikerjakan.", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", icon: CheckCircle2 },
  ditolak: { label: "Tidak dilanjutkan", arti: "Permintaan ini tidak dikerjakan. Lihat balasan untuk alasannya.", cls: "bg-slate-100 text-slate-600 ring-slate-200", icon: XCircle },
};

const JENIS_INFO: Record<JenisPermintaan, { judul: string; arti: string; contoh: string; icon: LucideIcon; warna: string }> = {
  bug: {
    judul: "Ada yang error",
    arti: "Fitur tidak berjalan semestinya, muncul pesan error, atau data salah.",
    contoh: "Contoh: tombol Ekspor tidak mengunduh apa pun.",
    icon: Bug,
    warna: "text-rose-600 bg-rose-50",
  },
  perbaikan: {
    judul: "Minta perubahan",
    arti: "Fitur sudah ada dan berjalan, tapi perlu diubah atau ditingkatkan.",
    contoh: "Contoh: tambah kolom No. WA di tabel pendaftar.",
    icon: Wrench,
    warna: "text-amber-600 bg-amber-50",
  },
  fitur_baru: {
    judul: "Ide fitur baru",
    arti: "Fitur yang belum ada sama sekali di dashboard.",
    contoh: "Contoh: laporan pendapatan bulanan otomatis.",
    icon: Lightbulb,
    warna: "text-violet-600 bg-violet-50",
  },
};

const PRIORITAS_INFO: Record<PrioritasPermintaan, string> = {
  rendah: "Bisa menunggu",
  sedang: "Dalam minggu ini",
  tinggi: "Mengganggu pekerjaan",
};

const tgl = (v: string) =>
  new Date(v).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });
const waktu = (v: string) =>
  new Date(v).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

// ─── Komponen kecil ───

/** Render ke <body> agar overlay selalu menutupi seluruh layar (tidak terpengaruh layout/header admin). */
function Portal({ children }: { children: React.ReactNode }) {
  const [siap, setSiap] = useState(false);
  useEffect(() => setSiap(true), []);
  return siap ? createPortal(children, document.body) : null;
}

function Badge({ cls, children }: { cls: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {children}
    </span>
  );
}

function StatusBadge({ s }: { s: StatusPermintaan }) {
  const i = STATUS_INFO[s];
  const Icon = i.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${i.cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {i.label}
    </span>
  );
}

/** Progres 3 langkah: Terkirim → Dikerjakan → Selesai. */
function Progres({ s, kecil }: { s: StatusPermintaan; kecil?: boolean }) {
  const langkah = ["Terkirim", "Dikerjakan", s === "ditolak" ? "Tidak dilanjutkan" : "Selesai"];
  const posisi = s === "baru" ? 0 : s === "diproses" ? 1 : 2;
  return (
    <ol className={`flex items-center ${kecil ? "gap-1" : "gap-2"}`} aria-label={`Progres: ${STATUS_INFO[s].label}`}>
      {langkah.map((l, i) => {
        const lewat = i <= posisi;
        const gagal = s === "ditolak" && i === 2;
        return (
          <li key={l} className="flex items-center gap-1">
            {i > 0 && <span className={`h-0.5 ${kecil ? "w-3" : "w-6 sm:w-10"} rounded ${lewat ? (gagal ? "bg-slate-300" : "bg-primary") : "bg-slate-200"}`} />}
            <span
              className={`grid shrink-0 place-items-center rounded-full ${kecil ? "h-4 w-4" : "h-6 w-6"} ${
                gagal ? "bg-slate-400 text-white" : lewat ? "bg-primary text-white" : "bg-slate-200 text-slate-400"
              }`}
            >
              {gagal ? <X className={kecil ? "h-2.5 w-2.5" : "h-3.5 w-3.5"} /> : <Check className={kecil ? "h-2.5 w-2.5" : "h-3.5 w-3.5"} />}
            </span>
            {!kecil && <span className={`text-xs ${lewat ? "font-semibold text-slate-800" : "text-slate-400"}`}>{l}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function KotakCari({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="flex h-11 w-full items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 transition-colors focus-within:border-brand-500/60 focus-within:ring-2 focus-within:ring-brand-500/15 sm:max-w-sm">
      <Search className="h-4 w-4 shrink-0 text-slate-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-slate-900 placeholder:text-slate-400 shadow-none outline-none focus:border-0 focus:shadow-none focus:outline-none focus:ring-0"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Hapus pencarian" className="grid h-7 w-7 place-items-center rounded-full text-slate-400 hover:bg-slate-100">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function Kosong({ icon: Icon, judul, sub, aksi }: { icon: LucideIcon; judul: string; sub: string; aksi?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400">
        <Icon className="h-6 w-6" />
      </span>
      <p className="mt-3 text-sm font-semibold text-slate-800">{judul}</p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{sub}</p>
      {aksi && <div className="mt-4">{aksi}</div>}
    </div>
  );
}

function DaftarRiwayat({ items }: { items: RiwayatItem[] }) {
  if (items.length === 0) return <p className="text-sm text-slate-500">Belum ada perubahan yang tercatat untuk fitur ini.</p>;
  return (
    <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
      {items.map((r) => (
        <li key={r.kunci} className="relative">
          <span className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-primary ring-1 ring-brand-500/30" />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500">{tgl(r.tanggal)}</span>
            {r.status && <Badge cls={`${STATUS_INFO[r.status].cls} ring-1`}>{STATUS_INFO[r.status].label}</Badge>}
            {r.jenis && <Badge cls="bg-slate-100 text-slate-600">{LABEL_JENIS[r.jenis]}</Badge>}
          </div>
          <p className="mt-0.5 text-sm font-medium text-slate-800">{r.judul}</p>
          {r.catatan && <p className="text-xs text-slate-500">Catatan: {r.catatan}</p>}
        </li>
      ))}
    </ol>
  );
}

/** Percakapan dengan tim developer (dari Help Desk), disegarkan tiap 30 detik. */
function BalasanHelpdesk({ id }: { id: number }) {
  const [data, setData] = useState<Balasan[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let batal = false;
    const muat = async () => {
      try {
        const res = await fetch(`/api/bdk/admin/permintaan-fitur/${id}/balasan`, { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (batal) return;
        if (!res.ok || !json?.success) setError(json?.error ?? "Gagal memuat balasan.");
        else {
          setError("");
          setData(json.data as Balasan[]);
        }
      } catch {
        if (!batal) setError("Gagal memuat balasan.");
      }
    };
    muat();
    const t = setInterval(() => document.visibilityState === "visible" && muat(), 30000);
    return () => {
      batal = true;
      clearInterval(t);
    };
  }, [id]);

  if (data === null && !error)
    return (
      <p className="flex items-center text-sm text-slate-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Memuat balasan…
      </p>
    );
  if (data === null)
    return (
      <p className="flex items-center gap-1.5 text-sm text-rose-600">
        <AlertCircle className="h-4 w-4" /> {error}
      </p>
    );
  if (data.length === 0)
    return (
      <div className="rounded-md bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">
        Belum ada balasan. Tim developer akan membalas di sini.
      </div>
    );
  return (
    <ul className="space-y-3">
      {data.map((m, i) => {
        const dev = m.dari === "agen";
        return (
          <li key={i} className={`flex ${dev ? "justify-start" : "justify-end"}`}>
            <div
              className={`max-w-[85%] rounded-md px-4 py-2.5 text-sm ${
                dev ? "rounded-tl-sm bg-slate-100 text-slate-800" : "rounded-tr-sm bg-primary text-white"
              }`}
            >
              <p className={`text-[11px] ${dev ? "text-slate-500" : "text-white/75"}`}>
                <span className="font-semibold">{dev ? `${m.oleh} · Tim developer` : m.oleh}</span> · {waktu(m.waktu)}
              </p>
              <p className="mt-0.5 whitespace-pre-wrap">{m.teks}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ─── Halaman ───

export default function DokumentasiPage() {
  const [tab, setTab] = useState<Tab>("fitur");
  const [msg, setMsg] = useState<Msg>(null);
  const [list, setList] = useState<Permintaan[]>([]);
  const [loading, setLoading] = useState(true);

  const [cari, setCari] = useState("");
  const [menuAktif, setMenuAktif] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusPermintaan | "">("");
  const [halaman, setHalaman] = useState(1);
  const [riwayatBuka, setRiwayatBuka] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);

  // formulir (modal)
  const [form, setForm] = useState(false);
  const [jenis, setJenis] = useState<JenisPermintaan>("perbaikan");
  const [prioritas, setPrioritas] = useState<PrioritasPermintaan>("sedang");
  const [fiturId, setFiturId] = useState("");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [catatan, setCatatan] = useState<Record<number, string>>({});
  const [bekerja, setBekerja] = useState<number | null>(null);
  const [hapusTarget, setHapusTarget] = useState<Permintaan | null>(null);

  const muat = useCallback(async () => {
    try {
      const res = await fetch("/api/bdk/admin/permintaan-fitur", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error();
      setList(json.data);
    } catch {
      setMsg({ ok: false, text: "Gagal memuat daftar permintaan." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  // Status mengikuti Help Desk: segarkan tiap 30 detik saat tab terlihat & saat kembali ke tab.
  useEffect(() => {
    const segarkan = () => {
      if (document.visibilityState === "visible") muat();
    };
    const t = setInterval(segarkan, 30000);
    document.addEventListener("visibilitychange", segarkan);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", segarkan);
    };
  }, [muat]);

  useEffect(() => {
    if (!msg?.ok) return;
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [msg]);

  // Esc menutup modal / panel detail
  useEffect(() => {
    if (!form && detailId === null) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (form) setForm(false);
      else setDetailId(null);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [form, detailId]);

  const statusFitur = useMemo(() => {
    const m = new Map<string, "diproses" | "selesai">();
    const sekarang = Date.now();
    for (const p of list) {
      if (!p.fitur) continue;
      if (p.status === "diproses") m.set(p.fitur, "diproses");
      else if (p.status === "selesai" && !m.has(p.fitur) && sekarang - Date.parse(p.selesaiAt ?? p.updatedAt) <= DUA_MINGGU)
        m.set(p.fitur, "selesai");
    }
    return m;
  }, [list]);

  const riwayatFitur = useMemo(() => {
    const m = new Map<string, RiwayatItem[]>();
    for (const f of FITUR_DOKUMENTASI) {
      const bawaan: RiwayatItem[] = (f.riwayat ?? []).map((r) => ({
        kunci: `b-${r.tanggal}-${r.catatan}`,
        tanggal: `${r.tanggal}T00:00:00+07:00`,
        judul: r.catatan,
      }));
      const minta: RiwayatItem[] = list
        .filter((p) => p.fitur === f.id)
        .map((p) => ({
          kunci: `p-${p.id}`,
          tanggal: p.status === "selesai" ? (p.selesaiAt ?? p.updatedAt) : p.createdAt,
          judul: p.judul,
          jenis: p.jenis,
          status: p.status,
          catatan: p.catatanDeveloper,
        }));
      m.set(f.id, [...bawaan, ...minta].sort((a, b) => Date.parse(b.tanggal) - Date.parse(a.tanggal)));
    }
    return m;
  }, [list]);

  // Fitur dikelompokkan per menu
  const kelompokFitur = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const cocok = FITUR_DOKUMENTASI.filter(
      (f) => (!menuAktif || f.menu === menuAktif) && (!q || `${f.fitur} ${f.penjelasan} ${f.menu}`.toLowerCase().includes(q)),
    );
    return MENU_DOKUMENTASI.map((m) => ({ ...m, fitur: cocok.filter((f) => f.menu === m.nama) })).filter((m) => m.fitur.length > 0);
  }, [cari, menuAktif]);
  const jumlahFiturTampil = kelompokFitur.reduce((n, m) => n + m.fitur.length, 0);

  const jumlahStatus = useMemo(() => {
    const n: Record<StatusPermintaan, number> = { baru: 0, diproses: 0, selesai: 0, ditolak: 0 };
    for (const p of list) n[p.status]++;
    return n;
  }, [list]);

  const permintaanTampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return list.filter(
      (p) =>
        (!statusFilter || p.status === statusFilter) &&
        (!q || `${p.judul} ${ringkasDeskripsi(p.deskripsi).teks} ${p.menu} ${p.pengaju}`.toLowerCase().includes(q)),
    );
  }, [list, cari, statusFilter]);

  const totalHalaman = Math.max(1, Math.ceil(permintaanTampil.length / PER_HALAMAN));
  const hal = Math.min(halaman, totalHalaman);
  const awal = (hal - 1) * PER_HALAMAN;
  const permintaanHalaman = permintaanTampil.slice(awal, awal + PER_HALAMAN);
  const aktif = jumlahStatus.baru + jumlahStatus.diproses;

  const detail = detailId !== null ? list.find((p) => p.id === detailId) ?? null : null;
  const namaFitur = (id: string) => FITUR_DOKUMENTASI.find((f) => f.id === id)?.fitur;

  function pindahTab(t: Tab) {
    setTab(t);
    setCari("");
    setHalaman(1);
    setRiwayatBuka(null);
  }

  function bukaForm(f?: FiturDoc, j?: JenisPermintaan) {
    setFiturId(f?.id ?? "");
    setJenis(j ?? (f ? "perbaikan" : "fitur_baru"));
    setFormError("");
    setForm(true);
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (judul.trim().length < 3) {
      setFormError("Isi judul minimal 3 karakter.");
      return;
    }
    const f = FITUR_DOKUMENTASI.find((x) => x.id === fiturId);
    setSaving(true);
    try {
      const res = await fetch("/api/bdk/admin/permintaan-fitur", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jenis, prioritas, judul, deskripsi, menu: f?.menu ?? "", fitur: f?.id ?? "" }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json.error ?? "Gagal mengirim permintaan.");
        return;
      }
      setJudul("");
      setDeskripsi("");
      setFiturId("");
      setPrioritas("sedang");
      setForm(false);
      setMsg({
        ok: true,
        text: json.helpdesk?.ok
          ? "Permintaan terkirim ke tim developer. Pantau progres dan balasannya di tab Permintaan Saya."
          : "Permintaan tersimpan, tetapi belum sampai ke tim developer. Buka detailnya lalu klik Kirim ulang.",
      });
      await muat();
      pindahTab("permintaan");
      if (json.data?.id) setDetailId(json.data.id);
    } catch {
      setFormError("Tidak dapat terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function ubah(id: number, data: { status?: StatusPermintaan; catatanDeveloper?: string }, ok: string) {
    setBekerja(id);
    try {
      const res = await fetch(`/api/bdk/admin/permintaan-fitur/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setMsg({ ok: false, text: json.error ?? "Gagal menyimpan." });
        return;
      }
      setList((prev) => prev.map((p) => (p.id === id ? json.data : p)));
      setMsg({ ok: true, text: ok });
    } catch {
      setMsg({ ok: false, text: "Tidak dapat terhubung ke server." });
    } finally {
      setBekerja(null);
    }
  }

  async function kirimUlang(id: number) {
    setBekerja(id);
    try {
      const res = await fetch(`/api/bdk/admin/permintaan-fitur/${id}/kirim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setMsg({ ok: false, text: json.error ?? "Gagal mengirim ke tim developer." });
        return;
      }
      setList((prev) => prev.map((p) => (p.id === id ? json.data : p)));
      setMsg({ ok: true, text: "Permintaan berhasil dikirim ke tim developer." });
    } catch {
      setMsg({ ok: false, text: "Tidak dapat terhubung ke server." });
    } finally {
      setBekerja(null);
    }
  }

  async function hapus() {
    const p = hapusTarget;
    if (!p) return;
    setBekerja(p.id);
    try {
      const res = await fetch(`/api/bdk/admin/permintaan-fitur/${p.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setMsg({ ok: false, text: json.error ?? "Gagal menghapus." });
        return;
      }
      setList((prev) => prev.filter((x) => x.id !== p.id));
      if (detailId === p.id) setDetailId(null);
      setMsg({ ok: true, text: "Permintaan dihapus." });
    } finally {
      setBekerja(null);
      setHapusTarget(null);
    }
  }

  const tabCls = (on: boolean) =>
    `relative flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition-colors ${
      on ? "bg-white font-semibold text-brand-600 shadow-sm ring-1 ring-slate-200" : "font-medium text-slate-500 hover:text-slate-800"
    }`;

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-10">
      {/* ── Kepala halaman ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dokumentasi & Permintaan</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Pelajari fungsi setiap fitur dashboard. Jika ada yang error, perlu diubah, atau punya ide fitur baru, kirimkan ke tim developer dari sini.
          </p>
        </div>
        <button type="button" onClick={() => bukaForm()} className={`${btnPrimary} shrink-0`}>
          <MessageSquarePlus className="h-4 w-4" />
          Ajukan permintaan
        </button>
      </div>

      {/* ── Cara kerja ── */}
      <ol className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: MessageSquarePlus, judul: "1. Ajukan", teks: "Klik Ajukan permintaan, pilih jenisnya, lalu jelaskan kebutuhan Anda." },
          { icon: Wrench, judul: "2. Dikerjakan", teks: "Tim developer menerima permintaan dan mengubah statusnya saat dikerjakan." },
          { icon: MessagesSquare, judul: "3. Pantau & baca balasan", teks: "Status dan balasan developer muncul otomatis di tab Permintaan Saya." },
        ].map((s) => (
          <li key={s.judul} className="flex gap-3 rounded-md bg-white p-4 ring-1 ring-slate-200/70">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
              <s.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">{s.judul}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{s.teks}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* ── Notifikasi ── */}
      {msg && (
        <div
          role={msg.ok ? "status" : "alert"}
          className={`flex items-start gap-2 rounded-md px-4 py-3 text-sm font-medium ring-1 ${
            msg.ok ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"
          }`}
        >
          {msg.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
          <span className="flex-1">{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} aria-label="Tutup" className="shrink-0 opacity-60 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ── Tab ── */}
      <div className="inline-flex gap-1 rounded-md bg-slate-100 p-1" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "fitur"} onClick={() => pindahTab("fitur")} className={tabCls(tab === "fitur")}>
          <BookOpen className="h-4 w-4" />
          Panduan fitur
        </button>
        <button type="button" role="tab" aria-selected={tab === "permintaan"} onClick={() => pindahTab("permintaan")} className={tabCls(tab === "permintaan")}>
          <Inbox className="h-4 w-4" />
          Permintaan saya
          {aktif > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white" title={`${aktif} permintaan masih berjalan`}>
              {aktif}
            </span>
          )}
        </button>
      </div>

      {tab === "fitur" ? (
        /* ════════ PANDUAN FITUR ════════ */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <KotakCari value={cari} onChange={setCari} placeholder="Cari fitur, mis. ekspor, kupon, video…" />
            <p className="text-xs text-slate-500 sm:ml-auto">{jumlahFiturTampil} dari {FITUR_DOKUMENTASI.length} fitur</p>
          </div>

          {/* Pilih menu */}
          <div className="flex flex-wrap gap-2">
            {[{ nama: "" }, ...MENU_DOKUMENTASI].map((m) => {
              const on = menuAktif === m.nama;
              const n = m.nama ? FITUR_DOKUMENTASI.filter((f) => f.menu === m.nama).length : FITUR_DOKUMENTASI.length;
              return (
                <button
                  key={m.nama || "semua"}
                  type="button"
                  onClick={() => setMenuAktif(m.nama)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors ${
                    on ? "bg-primary text-white ring-brand-500" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {m.nama || "Semua menu"} <span className={on ? "text-white/70" : "text-slate-400"}>{n}</span>
                </button>
              );
            })}
          </div>

          {kelompokFitur.length === 0 ? (
            <Kosong icon={Search} judul="Fitur tidak ditemukan" sub="Coba kata kunci lain, atau ajukan sebagai ide fitur baru." aksi={
              <button type="button" onClick={() => bukaForm(undefined, "fitur_baru")} className={btnGhost}>
                <Lightbulb className="h-4 w-4" /> Ajukan ide fitur baru
              </button>
            } />
          ) : (
            kelompokFitur.map((m) => (
              <section key={m.nama} className="rounded-md bg-white ring-1 ring-slate-200/70">
                <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-slate-900">
                    {m.nama} <span className="font-normal text-slate-400">· {m.fitur.length} fitur</span>
                  </h2>
                  <Link href={m.href} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
                    Buka menu <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </header>
                <ul className="divide-y divide-slate-100">
                  {m.fitur.map((f) => {
                    const s = statusFitur.get(f.id);
                    const jml = riwayatFitur.get(f.id)?.length ?? 0;
                    const buka = riwayatBuka === f.id;
                    return (
                      <li key={f.id} className="px-5 py-4">
                        <div className="flex flex-col gap-3 md:flex-row md:items-start">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-[15px] font-semibold text-slate-900">{f.fitur}</h3>
                              {fiturBaru(f) && <Badge cls="bg-sky-50 text-sky-700">Baru diperbarui</Badge>}
                              {s === "diproses" && <Badge cls="bg-amber-50 text-amber-700"><Wrench className="h-3 w-3" /> Sedang diperbaiki</Badge>}
                              {s === "selesai" && <Badge cls="bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-3 w-3" /> Baru saja diperbaiki</Badge>}
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-slate-600">{f.penjelasan}</p>
                            <p className="mt-1.5 text-xs text-slate-400">Terakhir diperbarui {tgl(`${f.diperbarui}T00:00:00+07:00`)}</p>
                          </div>
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setRiwayatBuka(buka ? null : f.id)}
                              aria-expanded={buka}
                              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium ring-1 transition-colors ${
                                buka ? "bg-brand-50 text-brand-600 ring-brand-500/30" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              <History className="h-3.5 w-3.5" />
                              Riwayat{jml > 0 ? ` (${jml})` : ""}
                            </button>
                            <button
                              type="button"
                              onClick={() => bukaForm(f, "bug")}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-rose-600 ring-1 ring-slate-200 transition-colors hover:bg-rose-50"
                            >
                              <Bug className="h-3.5 w-3.5" />
                              Laporkan error
                            </button>
                            <button
                              type="button"
                              onClick={() => bukaForm(f, "perbaikan")}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-brand-600 ring-1 ring-slate-200 transition-colors hover:bg-primary/5"
                            >
                              <Wrench className="h-3.5 w-3.5" />
                              Minta perubahan
                            </button>
                          </div>
                        </div>
                        {buka && (
                          <div className="mt-3 rounded-md bg-slate-50 px-5 py-4">
                            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Riwayat perubahan</p>
                            <DaftarRiwayat items={riwayatFitur.get(f.id) ?? []} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </div>
      ) : (
        /* ════════ PERMINTAAN SAYA ════════ */
        <div className="space-y-4">
          {/* Ringkasan status (sekaligus filter) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { s: "" as const, label: "Semua", n: list.length, Icon: Inbox, cls: "bg-slate-100 text-slate-700" },
              ...STATUS_PERMINTAAN.map((s) => ({ s, label: STATUS_INFO[s].label, n: jumlahStatus[s], Icon: STATUS_INFO[s].icon, cls: STATUS_INFO[s].cls })),
            ]
              .map(({ s, label, n, Icon, cls }) => {
                const on = statusFilter === s;
                return (
                  <button
                    key={s || "semua"}
                    type="button"
                    onClick={() => {
                      setStatusFilter(s);
                      setHalaman(1);
                    }}
                    aria-pressed={on}
                    className={`flex items-center gap-3 rounded-md bg-white p-3.5 text-left ring-1 transition ${
                      on ? "ring-2 ring-brand-500" : "ring-slate-200/70 hover:ring-slate-300"
                    }`}
                  >
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${cls}`}>
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span>
                      <span className="block text-lg font-bold leading-tight text-slate-900">{n}</span>
                      <span className="block text-xs text-slate-500">{label}</span>
                    </span>
                  </button>
                );
              })}
          </div>

          <KotakCari value={cari} onChange={(v) => { setCari(v); setHalaman(1); }} placeholder="Cari judul atau isi permintaan…" />

          {loading ? (
            <div className="flex justify-center py-16">
              <div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-ink" />
            </div>
          ) : permintaanTampil.length === 0 ? (
            list.length === 0 ? (
              <Kosong
                icon={Inbox}
                judul="Belum ada permintaan"
                sub="Permintaan yang Anda kirim ke tim developer akan muncul di sini beserta progres dan balasannya."
                aksi={
                  <button type="button" onClick={() => bukaForm()} className={btnPrimary}>
                    <MessageSquarePlus className="h-4 w-4" /> Ajukan permintaan pertama
                  </button>
                }
              />
            ) : (
              <Kosong icon={Search} judul="Tidak ada yang cocok" sub="Ubah kata kunci atau pilih status lain." />
            )
          ) : (
            <>
              <ul className="space-y-2.5">
                {permintaanHalaman.map((p) => {
                  const J = JENIS_INFO[p.jenis];
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setDetailId(p.id)}
                        className="group flex w-full flex-col gap-3 rounded-md bg-white p-4 text-left ring-1 ring-slate-200/70 transition hover:ring-brand-500/40 sm:flex-row sm:items-center"
                      >
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-md ${J.warna}`}>
                          <J.icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold text-slate-900 group-hover:text-brand-600">{p.judul}</span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {LABEL_JENIS[p.jenis]}
                            {p.fitur && namaFitur(p.fitur) ? ` · ${p.menu} › ${namaFitur(p.fitur)}` : p.menu ? ` · ${p.menu}` : ""} · Diajukan {tgl(p.createdAt)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-3">
                          {!p.helpdeskKode && <Badge cls="bg-red-50 text-red-600">Belum terkirim</Badge>}
                          <span className="hidden md:block"><Progres s={p.status} kecil /></span>
                          <StatusBadge s={p.status} />
                          <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-brand-600" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {totalHalaman > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {awal + 1}–{awal + permintaanHalaman.length} dari {permintaanTampil.length} permintaan
                  </span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setHalaman(Math.max(1, hal - 1))} disabled={hal === 1} className="grid h-8 w-8 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40" aria-label="Sebelumnya">
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span>
                      Halaman <b className="text-slate-700">{hal}</b> / {totalHalaman}
                    </span>
                    <button type="button" onClick={() => setHalaman(Math.min(totalHalaman, hal + 1))} disabled={hal === totalHalaman} className="grid h-8 w-8 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40" aria-label="Berikutnya">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ════════ PANEL DETAIL PERMINTAAN ════════ */}
      {detail && (
        <Portal>
        <div className="fixed inset-0 z-[90] flex justify-end bg-slate-900/30" onMouseDown={(e) => e.target === e.currentTarget && setDetailId(null)}>
          <aside role="dialog" aria-modal="true" aria-label="Detail permintaan" className="flex h-[100dvh] w-full max-w-xl flex-col bg-white shadow-2xl">
            <header className="flex items-start gap-3 border-b border-slate-100 px-6 py-4">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-md ${JENIS_INFO[detail.jenis].warna}`}>
                {(() => {
                  const I = JENIS_INFO[detail.jenis].icon;
                  return <I className="h-5 w-5" />;
                })()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">
                  {LABEL_JENIS[detail.jenis]} · Prioritas {LABEL_PRIORITAS[detail.prioritas].toLowerCase()}
                </p>
                <h2 className="text-base font-bold text-slate-900">{detail.judul}</h2>
              </div>
              <button type="button" onClick={() => setDetailId(null)} aria-label="Tutup" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Status */}
              <section className="rounded-md bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge s={detail.status} />
                  <span className="text-xs text-slate-500">
                    {detail.status === "selesai" && detail.selesaiAt ? `Selesai ${tgl(detail.selesaiAt)}` : `Diajukan ${waktu(detail.createdAt)}`}
                  </span>
                </div>
                <div className="mt-4">
                  <Progres s={detail.status} />
                </div>
                <p className="mt-3 text-sm text-slate-600">{STATUS_INFO[detail.status].arti}</p>
                {!detail.helpdeskKode && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-red-50 px-3.5 py-3 text-sm text-red-700 ring-1 ring-red-200">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span className="flex-1">Permintaan ini belum sampai ke tim developer.</span>
                    <button type="button" disabled={bekerja === detail.id} onClick={() => kirimUlang(detail.id)} className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                      {bekerja === detail.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Kirim ulang
                    </button>
                  </div>
                )}
              </section>

              {/* Balasan */}
              {detail.helpdeskKode && (
                <section>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <MessagesSquare className="h-4 w-4 text-brand-600" /> Balasan tim developer
                  </h3>
                  <BalasanHelpdesk id={detail.id} />
                </section>
              )}

              {/* Isi permintaan */}
              <section>
                <h3 className="mb-2 text-sm font-bold text-slate-900">Isi permintaan</h3>
                <dl className="mb-3 grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
                  <dt className="text-slate-500">Fitur</dt>
                  <dd className="text-slate-800">
                    {detail.fitur && namaFitur(detail.fitur) ? `${detail.menu} › ${namaFitur(detail.fitur)}` : detail.menu || "Fitur baru / umum"}
                  </dd>
                  <dt className="text-slate-500">Diajukan oleh</dt>
                  <dd className="text-slate-800">{detail.pengaju || "-"}</dd>
                </dl>
                <div className="rounded-md py-1 ring-1 ring-slate-200">
                  <EditorDeskripsi key={`v${detail.id}`} readOnly value={detail.deskripsi} />
                </div>
              </section>

              {/* Kelola */}
              <details className="group rounded-md ring-1 ring-slate-200">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-700">
                  <Settings2 className="h-4 w-4 text-slate-400" />
                  Kelola permintaan
                  <ChevronRight className="ml-auto h-4 w-4 text-slate-400 transition-transform group-open:rotate-90" />
                </summary>
                <div className="space-y-4 border-t border-slate-100 px-4 py-4">
                  <div>
                    <label htmlFor="d-status" className={lbl}>Ubah status</label>
                    <select
                      id="d-status"
                      value={detail.status}
                      disabled={bekerja === detail.id}
                      onChange={(e) => ubah(detail.id, { status: e.target.value as StatusPermintaan }, "Status diperbarui.")}
                      className={field}
                    >
                      {STATUS_PERMINTAAN.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_INFO[s].label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-slate-500">Biasanya diubah oleh tim developer. Perubahan ikut tercatat di Help Desk.</p>
                  </div>
                  <div>
                    <label htmlFor="d-catatan" className={lbl}>Catatan</label>
                    <div className="flex gap-2">
                      <input
                        id="d-catatan"
                        value={catatan[detail.id] ?? detail.catatanDeveloper}
                        maxLength={MAKS_CATATAN}
                        onChange={(e) => setCatatan((prev) => ({ ...prev, [detail.id]: e.target.value }))}
                        placeholder="Catatan singkat, tampil di riwayat fitur"
                        className={field}
                      />
                      <button
                        type="button"
                        disabled={bekerja === detail.id || (catatan[detail.id] ?? detail.catatanDeveloper) === detail.catatanDeveloper}
                        onClick={() => ubah(detail.id, { catatanDeveloper: catatan[detail.id] ?? detail.catatanDeveloper }, "Catatan disimpan.")}
                        className={`${btnGhost} shrink-0`}
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHapusTarget(detail)}
                    disabled={bekerja === detail.id}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:underline disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" /> Hapus permintaan
                  </button>
                </div>
              </details>
            </div>
          </aside>
        </div>
        </Portal>
      )}

      {/* ════════ FORMULIR PENGAJUAN ════════ */}
      {form && (
        <Portal>
        <div
          className="fixed inset-0 z-[95] flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setForm(false)}
        >
          <form
            onSubmit={kirim}
            role="dialog"
            aria-modal="true"
            aria-label="Ajukan permintaan"
            className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-md"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Ajukan permintaan</h2>
                <p className="text-sm text-slate-500">Isi 4 langkah di bawah. Tim developer akan membalas di tab Permintaan saya.</p>
              </div>
              <button type="button" onClick={() => setForm(false)} aria-label="Tutup" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* 1. Jenis */}
              <fieldset>
                <legend className={lbl}>1. Apa yang ingin Anda sampaikan?</legend>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(Object.keys(JENIS_INFO) as JenisPermintaan[]).map((j) => {
                    const J = JENIS_INFO[j];
                    const on = jenis === j;
                    return (
                      <label
                        key={j}
                        className={`flex cursor-pointer flex-col gap-2 rounded-md p-3.5 ring-1 transition ${
                          on ? "bg-primary/5 ring-2 ring-brand-500" : "ring-slate-200 hover:ring-slate-300"
                        }`}
                      >
                        <input type="radio" name="jenis" value={j} checked={on} onChange={() => setJenis(j)} className="sr-only" />
                        <span className="flex items-center gap-2">
                          <span className={`grid h-8 w-8 place-items-center rounded-md ${J.warna}`}>
                            <J.icon className="h-4 w-4" />
                          </span>
                          <span className="text-sm font-semibold text-slate-900">{J.judul}</span>
                          {on && <CheckCircle2 className="ml-auto h-4 w-4 text-brand-600" />}
                        </span>
                        <span className="text-xs leading-relaxed text-slate-600">{J.arti}</span>
                        <span className="text-[11px] italic text-slate-400">{J.contoh}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* 2. Fitur */}
              <div>
                <label htmlFor="pf-fitur" className={lbl}>2. Fitur mana yang dimaksud?</label>
                <select id="pf-fitur" value={fiturId} onChange={(e) => setFiturId(e.target.value)} className={field}>
                  <option value="">{jenis === "fitur_baru" ? "Fitur baru (belum ada)" : "Tidak tahu / umum"}</option>
                  {MENU_DOKUMENTASI.map((m) => {
                    const fs = FITUR_DOKUMENTASI.filter((f) => f.menu === m.nama);
                    if (!fs.length) return null;
                    return (
                      <optgroup key={m.nama} label={m.nama}>
                        {fs.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.fitur}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              {/* 3. Judul + prioritas */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="pf-judul" className={lbl}>3. Judul singkat</label>
                  <input
                    id="pf-judul"
                    value={judul}
                    maxLength={MAKS_JUDUL}
                    onChange={(e) => setJudul(e.target.value)}
                    placeholder={jenis === "bug" ? "Mis. Tombol ekspor tidak mengunduh file" : jenis === "perbaikan" ? "Mis. Tambah filter tanggal di Data Pendaftar" : "Mis. Laporan pendapatan bulanan"}
                    className={field}
                    required
                  />
                  <p className="mt-1 text-right text-[11px] text-slate-400">{judul.length}/{MAKS_JUDUL}</p>
                </div>
                <fieldset>
                  <legend className="mb-1.5 block text-sm font-semibold text-slate-800">Seberapa mendesak?</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {PRIORITAS_PERMINTAAN.map((p) => {
                      const on = prioritas === p;
                      return (
                        <label
                          key={p}
                          className={`cursor-pointer rounded-md px-3 py-2.5 text-center ring-1 transition ${
                            on ? "bg-primary text-white ring-brand-500" : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-300"
                          }`}
                        >
                          <input type="radio" name="prioritas" value={p} checked={on} onChange={() => setPrioritas(p)} className="sr-only" />
                          <span className="block text-sm font-semibold">{LABEL_PRIORITAS[p]}</span>
                          <span className={`block text-[11px] ${on ? "text-white/80" : "text-slate-500"}`}>{PRIORITAS_INFO[p]}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              {/* 4. Deskripsi */}
              <div>
                <span className={lbl}>4. Jelaskan lebih detail</span>
                <div className="mb-2 rounded-md bg-sky-50 px-3.5 py-2.5 text-xs leading-relaxed text-sky-800">
                  {jenis === "bug" ? (
                    <>Tuliskan: <b>apa yang Anda lakukan</b>, <b>apa yang terjadi</b>, dan <b>apa yang seharusnya terjadi</b>. Lampirkan screenshot bila ada.</>
                  ) : jenis === "perbaikan" ? (
                    <>Tuliskan: <b>kondisi sekarang</b>, <b>perubahan yang diinginkan</b>, dan <b>alasannya</b>.</>
                  ) : (
                    <>Tuliskan: <b>fitur apa yang dibutuhkan</b>, <b>siapa yang memakai</b>, dan <b>masalah apa yang diselesaikan</b>.</>
                  )}{" "}
                  Ketik <b>/</b> untuk menambah gambar atau file (maks. 20 MB).
                </div>
                <div className="rounded-md ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-brand-500/40">
                  <EditorDeskripsi onChange={setDeskripsi} onError={setFormError} />
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
              {formError && (
                <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-red-600 sm:mr-auto">
                  <AlertCircle className="h-4 w-4" /> {formError}
                </p>
              )}
              <button type="button" onClick={() => setForm(false)} className={btnGhost}>
                Batal
              </button>
              <button type="submit" disabled={saving} className={btnPrimary}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Kirim ke tim developer
              </button>
            </div>
          </form>
        </div>
        </Portal>
      )}

      <ConfirmDialog
        open={hapusTarget !== null}
        title="Hapus permintaan?"
        description="Permintaan ini akan dihapus permanen dari daftar."
        detail={hapusTarget?.judul}
        loading={bekerja !== null && bekerja === hapusTarget?.id}
        onConfirm={hapus}
        onCancel={() => setHapusTarget(null)}
      />
    </div>
  );
}
