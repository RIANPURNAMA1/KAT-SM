"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
  MessageCircle,
  PencilLine,
  PhoneCall,
  PhoneOff,
  Search,
  UserCheck,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  FOLLOW_UP,
  GRUP_FOLLOW_UP,
  followUpInfo,
  langkahBerikutnya,
  pesanFollowUp,
  waMeLink,
  type FollowUpGrup,
  type FollowUpStatus,
} from "@/lib/bdk-ui/follow-up";
import { infoStatusPeserta, type StatusPesertaKey } from "@/lib/bdk-ui/status-peserta";
import { useStatusKustom } from "@/components/bdk/StatusPesertaManual";
import { formatJadwal } from "@/lib/bdk-ui/jadwal-format";

type Row = {
  id: number;
  nama: string;
  whatsapp: string;
  email: string;
  kabupaten: string;
  posisi: string | null;
  aksesAktifAt: string;
  aksesVia: string | null;
  followUpStatus: FollowUpStatus;
  followUpCatatan: string | null;
  followUpAt: string | null;
  jumlahRiwayat: number;
  jadwal: { tanggal: string; jam: string } | null;
  statusPeserta: StatusPesertaKey;
  statusManual?: string | null;
};
type Log = { id: number; status: string; catatan: string | null; oleh: string | null; createdAt: string };
type Msg = { ok: boolean; text: string } | null;

const LIMIT = 20;
const IKON_GRUP: Record<FollowUpGrup, LucideIcon> = {
  belum: UserRound,
  fu: PhoneCall,
  tidak_respon: AlertCircle,
  nomor_tidak_aktif: PhoneOff,
  siap_bp: UserCheck,
};
const WARNA_GRUP: Record<FollowUpGrup, string> = {
  belum: "text-slate-600 bg-slate-100",
  fu: "text-sky-700 bg-sky-50",
  tidak_respon: "text-amber-700 bg-amber-50",
  nomor_tidak_aktif: "text-rose-700 bg-rose-50",
  siap_bp: "text-emerald-700 bg-emerald-50",
};

function waktuRelatif(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const menit = Math.round((Date.now() - d.getTime()) / 60000);
  if (menit < 1) return "baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.round(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.round(jam / 24);
  if (hari < 7) return `${hari} hari lalu`;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

const tanggalPendek = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

function BadgeFU({ status }: { status: string }) {
  const f = followUpInfo(status);
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${f.tone}`}>
      {f.label}
    </span>
  );
}

export default function FollowUpPage() {
  const statusKustom = useStatusKustom();
  const [rows, setRows] = useState<Row[]>([]);
  const [jumlah, setJumlah] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [grup, setGrup] = useState<FollowUpGrup | "">("belum");
  const [status, setStatus] = useState<FollowUpStatus | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [cepat, setCepat] = useState<number | null>(null);
  const [edit, setEdit] = useState<Row | null>(null);

  const muat = useCallback(() => {
    setLoading(true);
    setError("");
    const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (status !== null) p.set("status", status);
    else if (grup) p.set("grup", grup);
    if (search) p.set("search", search);
    fetch(`/api/bdk/admin/follow-up?${p}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (!j.success) throw new Error(j.error || "Gagal memuat data follow up.");
        setRows(j.data);
        setJumlah(j.jumlah ?? {});
        setTotal(j.total);
        setTotalPages(j.totalPages);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Gagal memuat data follow up."))
      .finally(() => setLoading(false));
  }, [page, grup, status, search]);

  useEffect(muat, [muat]);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);

  const totalSemua = Object.values(jumlah).reduce((a, b) => a + b, 0);
  const jumlahGrup = (g: FollowUpGrup) => FOLLOW_UP.filter((f) => f.grup === g).reduce((a, f) => a + (jumlah[f.value] ?? 0), 0);

  function pilihGrup(g: FollowUpGrup | "") {
    setGrup(g);
    setStatus(null);
    setPage(1);
  }

  async function simpanStatus(r: Row, next: FollowUpStatus, catatan = "") {
    const res = await fetch(`/api/bdk/admin/follow-up/${r.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next, catatan }),
    });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j?.success) throw new Error(j?.error || "Status follow up gagal disimpan.");
    // Beri tahu sidebar supaya badge "belum dihubungi" ikut diperbarui.
    window.dispatchEvent(new Event("follow-up:berubah"));
  }

  async function langkahCepat(r: Row, next: FollowUpStatus) {
    setCepat(r.id);
    try {
      await simpanStatus(r, next, r.followUpCatatan ?? "");
      setMsg({ ok: true, text: `${r.nama} → ${followUpInfo(next).label}.` });
      muat();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setCepat(null);
    }
  }

  const linkPeserta = typeof window !== "undefined" ? `${window.location.origin}/peserta` : "/peserta";
  const subStatus = grup === "fu" || grup === "tidak_respon" ? FOLLOW_UP.filter((f) => f.grup === grup) : [];

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <header>
        <h1 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <PhoneCall className="h-5 w-5 text-brand-600" /> Follow Up Peserta
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Peserta yang sudah bayar otomatis masuk ke sini dengan status <b className="font-semibold text-slate-700">Belum dihubungi</b>.
          Hubungi lewat WhatsApp, lalu catat hasilnya sampai peserta siap ikut Business Presentation.
        </p>
      </header>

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

      {/* Ringkasan per tahap (sekaligus filter) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {[{ key: "" as const, label: "Semua sudah bayar", n: totalSemua, Icon: Users, warna: "text-brand-600 bg-brand-50" }, ...GRUP_FOLLOW_UP.map((g) => ({ key: g.key, label: g.label, n: jumlahGrup(g.key), Icon: IKON_GRUP[g.key], warna: WARNA_GRUP[g.key] }))].map(
          ({ key, label, n, Icon, warna }) => {
            const aktif = grup === key;
            return (
              <button
                key={key || "semua"}
                type="button"
                onClick={() => pilihGrup(key)}
                aria-pressed={aktif}
                className={`flex items-center gap-3 rounded-md bg-white p-3 text-left shadow-sm ring-1 transition ${
                  aktif ? "ring-2 ring-brand-500" : "ring-slate-200/70 hover:ring-slate-300"
                }`}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${warna}`}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-lg font-bold leading-tight text-slate-900">{n}</span>
                  <span className="block truncate text-[11px] font-medium text-slate-500">{label}</span>
                </span>
              </button>
            );
          },
        )}
      </div>

      <section className="overflow-hidden rounded-md border border-white/80 bg-white/85 shadow-card">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          {subStatus.length > 0 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tahap">
              <button
                type="button"
                onClick={() => { setStatus(null); setPage(1); }}
                className={`h-8 rounded-full px-3 text-xs font-semibold ring-1 transition ${status === null ? "bg-primary text-white ring-brand-500" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}
              >
                Semua
              </button>
              {subStatus.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => { setStatus(f.value); setPage(1); }}
                  className={`h-8 rounded-full px-3 text-xs font-semibold ring-1 transition ${status === f.value ? "bg-primary text-white ring-brand-500" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"}`}
                >
                  {f.label} <span className="opacity-70">({jumlah[f.value] ?? 0})</span>
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}
            className="ml-auto flex w-full items-center gap-2 sm:w-auto"
          >
            <div className="relative flex-1 sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama, email, atau WhatsApp..."
                className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <button type="submit" className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-700">Cari</button>
          </form>
        </div>

        {error ? (
          <p role="alert" className="flex items-center gap-2 px-4 py-10 text-sm font-medium text-red-700">
            <AlertCircle className="h-4 w-4" /> {error}
          </p>
        ) : loading && rows.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat peserta...
          </div>
        ) : rows.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              {search ? "Tidak ada peserta yang cocok." : grup === "belum" ? "Semua peserta sudah dihubungi. Mantap!" : "Belum ada peserta di tahap ini."}
            </p>
          </div>
        ) : (
          <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`}>
            <table className="w-full min-w-[920px] text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Peserta</th>
                  <th className="px-4 py-2.5">Sudah bayar</th>
                  <th className="px-4 py-2.5">Status peserta</th>
                  <th className="px-4 py-2.5">Status follow up</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const next = langkahBerikutnya(r.followUpStatus);
                  const sp = infoStatusPeserta(r.statusPeserta, r.statusManual, statusKustom);
                  return (
                    <tr key={r.id} className="align-top hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <Link href={`/admin/bdk/pendaftar/${r.id}`} className="font-semibold text-slate-900 hover:text-brand-600 hover:underline">
                          {r.nama}
                        </Link>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">{r.whatsapp}</p>
                        <p className="truncate text-xs text-slate-400">{r.email}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {tanggalPendek(r.aksesAktifAt)}
                        {r.aksesVia && r.aksesVia !== "pembayaran" && <p className="text-[11px] capitalize text-slate-400">via {r.aksesVia}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sp.tone}`} style={sp.style}>{sp.label}</span>
                        {r.jadwal && <p className="mt-1 whitespace-nowrap text-[11px] text-slate-500">{formatJadwal(r.jadwal.tanggal, r.jadwal.jam)}</p>}
                      </td>
                      <td className="max-w-[260px] px-4 py-3">
                        <BadgeFU status={r.followUpStatus} />
                        {r.followUpAt && <p className="mt-1 text-[11px] text-slate-400">Diperbarui {waktuRelatif(r.followUpAt)}</p>}
                        {r.followUpCatatan && <p className="mt-1 line-clamp-2 text-xs text-slate-600">“{r.followUpCatatan}”</p>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <a
                            href={waMeLink(r.whatsapp, pesanFollowUp(r.nama, r.followUpStatus, linkPeserta))}
                            target="_blank"
                            rel="noreferrer"
                            title="Buka WhatsApp dengan pesan siap kirim"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500 px-2.5 text-xs font-semibold text-white hover:bg-emerald-600"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> Chat WA
                          </a>
                          {next && (
                            <button
                              type="button"
                              disabled={cepat === r.id}
                              onClick={() => langkahCepat(r, next)}
                              title={`Tandai sebagai ${followUpInfo(next).label}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-brand-500/30 bg-white px-2.5 text-xs font-semibold text-brand-600 hover:bg-primary/5 disabled:opacity-60"
                            >
                              {cepat === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />}
                              {followUpInfo(next).label}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEdit(r)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <PencilLine className="h-3.5 w-3.5" /> Update
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginasi */}
        {total > 0 && (
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
            <span>
              {total} peserta{totalPages > 1 && ` · halaman ${page} dari ${totalPages}`}
            </span>
            {totalPages > 1 && (
              <div className="flex gap-1">
                <button type="button" aria-label="Sebelumnya" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Berikutnya" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {edit && (
        <UpdateFollowUp
          row={edit}
          linkPeserta={linkPeserta}
          onClose={() => setEdit(null)}
          onSave={async (next, catatan) => {
            await simpanStatus(edit, next, catatan);
            setMsg({ ok: true, text: `Follow up ${edit.nama} disimpan: ${followUpInfo(next).label}.` });
            setEdit(null);
            muat();
          }}
        />
      )}
    </div>
  );
}

/** Panel update status follow up + catatan + riwayat. */
function UpdateFollowUp({
  row,
  linkPeserta,
  onClose,
  onSave,
}: {
  row: Row;
  linkPeserta: string;
  onClose: () => void;
  onSave: (status: FollowUpStatus, catatan: string) => Promise<void>;
}) {
  const [pilih, setPilih] = useState<FollowUpStatus>(langkahBerikutnya(row.followUpStatus) ?? row.followUpStatus);
  const [catatan, setCatatan] = useState("");
  const [simpan, setSimpan] = useState(false);
  const [error, setError] = useState("");
  const [riwayat, setRiwayat] = useState<Log[] | null>(null);

  useEffect(() => {
    fetch(`/api/bdk/admin/follow-up/${row.id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setRiwayat(j.success ? j.data : []))
      .catch(() => setRiwayat([]));
  }, [row.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSimpan(true);
    setError("");
    try {
      await onSave(pilih, catatan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
      setSimpan(false);
    }
  }

  // Dirender lewat portal ke <body>: lapisan gelap menutup seluruh layar (termasuk header admin),
  // tidak terpengaruh pembungkus halaman yang membuat posisi "fixed" bergeser.
  return createPortal(
    <div className="fixed inset-0 z-[70] flex justify-end bg-slate-900/40" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-fu"
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">Update follow up</p>
            <h2 id="judul-fu" className="truncate text-base font-bold text-slate-900">{row.nama}</h2>
            <p className="font-mono text-xs text-slate-500">{row.whatsapp}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            <span>Status sekarang</span>
            <BadgeFU status={row.followUpStatus} />
          </div>

          <fieldset>
            <legend className="text-xs font-semibold text-slate-700">Pilih status baru</legend>
            <div className="mt-2 space-y-3">
              {GRUP_FOLLOW_UP.map((g) => (
                <div key={g.key}>
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <span className={`h-1.5 w-1.5 rounded-full ${g.dot}`} /> {g.label}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FOLLOW_UP.filter((f) => f.grup === g.key).map((f) => {
                      const on = pilih === f.value;
                      const pendek = f.grup === "fu" || f.grup === "tidak_respon" ? f.label.replace(/^.* (\d)$/, "Ke-$1") : f.label;
                      return (
                        <label
                          key={f.value || "belum"}
                          className={`flex cursor-pointer items-center justify-center rounded-lg px-2 py-2 text-center text-xs font-semibold ring-1 transition ${
                            f.grup === "fu" || f.grup === "tidak_respon" ? "" : "col-span-3"
                          } ${on ? "bg-primary text-white ring-brand-500" : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"}`}
                        >
                          <input type="radio" name="status" value={f.value} checked={on} onChange={() => setPilih(f.value)} className="sr-only" />
                          {pendek}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Catatan <span className="font-normal text-slate-400">(opsional)</span></span>
            <textarea
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              maxLength={500}
              placeholder="Mis. sudah dichat, minta dihubungi lagi besok sore..."
              className="mt-1.5 min-h-[80px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </label>

          <a
            href={waMeLink(row.whatsapp, pesanFollowUp(row.nama, pilih, linkPeserta))}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <MessageCircle className="h-4 w-4" /> Chat WhatsApp dengan pesan siap kirim
          </a>

          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <History className="h-3.5 w-3.5" /> Riwayat follow up
            </p>
            {riwayat === null ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat...</p>
            ) : riwayat.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">Belum ada riwayat. Peserta ini belum pernah dihubungi.</p>
            ) : (
              <ol className="mt-2 space-y-3 border-l-2 border-slate-100 pl-4">
                {riwayat.map((l) => (
                  <li key={l.id} className="relative">
                    <span className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-2 ring-white ${followUpInfo(l.status).dot}`} />
                    <div className="flex flex-wrap items-center gap-2">
                      <BadgeFU status={l.status} />
                      <span className="text-[11px] text-slate-400">
                        {new Date(l.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                        {l.oleh && ` · ${l.oleh}`}
                      </span>
                    </div>
                    {l.catatan && <p className="mt-1 text-xs text-slate-600">{l.catatan}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <div className="border-t border-slate-100 px-5 py-3">
          {error && <p role="alert" className="mb-2 text-xs font-medium text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-10 flex-1 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Batal
            </button>
            <button type="submit" disabled={simpan} className="inline-flex h-10 flex-[2] items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60">
              {simpan && <Loader2 className="h-4 w-4 animate-spin" />} Simpan follow up
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
