"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronDown, ChevronRight, ClipboardCheck, Info, MessageCircle, Search, Sparkles, User, Users, X } from "lucide-react";
import type { BdkRow } from "@/lib/bdk";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { formatTanggal, STATUS_LABEL } from "@/lib/bdk-ui/jadwal-format";
import { SUHU_MINAT, isSuhu } from "@/lib/bdk-ui/hasil-bp";

const PAGE = 10; // jumlah pendaftar yang tampil per "Tampilkan lagi"
const isBP = (v: string) => v.trim().toLowerCase().replace(/[\s_]+/g, "-") === "business-presentation";
const STAGES = ["Isi form", "Bayar", "Video Materi", "Pilih posisi", "Jadwal BP", "Konsultasi lanjutan"];

type Stage = { k: string; done: boolean; note: string; partial?: boolean; gagal?: boolean; detail?: boolean };
const jadwalSingkat = (r: BdkRow) => (r.sesi ? `${formatTanggal(r.sesi.tanggal, false)} · ${r.sesi.jam}` : r.jadwal);
const stagesOf = (r: BdkRow): Stage[] => [
  { k: "Isi form", done: true, note: fmtDate(r.createdAt) },
  { k: "Bayar", done: r.bayar === "AKTIF", note: r.bayar === "AKTIF" ? "Lunas" : r.bayar === "VERIFIKASI" ? "Menunggu verifikasi" : r.bayar === "DITOLAK" ? "Ditolak" : "Belum bayar", partial: r.bayar === "VERIFIKASI" },
  { k: "Video Materi", done: r.videoSelesai, note: r.videoSelesai ? "Selesai" : r.videoPersen > 0 ? `${r.videoPersen}%` : "Belum mulai", partial: !r.videoSelesai && r.videoPersen > 0 },
  { k: "Pilih posisi", done: Boolean(r.posisi), note: r.posisi ? `Kategori ${r.posisi}` : "Belum" },
  { k: "Jadwal BP", done: Boolean(r.jadwal || r.sesi), note: jadwalSingkat(r) ?? "Belum", detail: Boolean(r.sesi) },
  // Hijau bila peserta diabsen HADIR di Business Presentation oleh admin BDK (Absensi BP).
  // Data lama tanpa absensi tetap dianggap selesai bila "Status Join Program" = Business Presentation.
  {
    k: "Konsultasi lanjutan",
    done: r.sesi?.kehadiran === "hadir" || (!r.sesi?.kehadiran && isBP(r.eventStatus)),
    gagal: r.sesi?.kehadiran === "tidak_hadir",
    note: r.sesi?.kehadiran === "hadir"
      ? `Hadir BP${isSuhu(r.sesi.suhu) ? ` · ${SUHU_MINAT[r.sesi.suhu].ikon} ${SUHU_MINAT[r.sesi.suhu].label}` : ""}`
      : r.sesi?.kehadiran === "tidak_hadir" ? "Tidak hadir BP" : isBP(r.eventStatus) ? "Business Presentation" : "Belum",
    detail: Boolean(r.sesi),
  },
];

/** Tracking perjalanan pendaftar BDK. Aman untuk ratusan pendaftar: cari, filter tahap, urutkan, dan tampil bertahap. */
export function ParticipantTracking({ bdk, program = "Bisnis di Korea", code = "BDK" }: { bdk: BdkRow[]; program?: string; code?: string }) {
  const [hidden, setHidden] = useState(true); // default tersembunyi
  const [q, setQ] = useState("");
  const [stage, setStage] = useState(""); // "" semua | nama tahap saat ini | "selesai"
  const [sort, setSort] = useState<"maju" | "mundur" | "baru">("maju");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [detail, setDetail] = useState<BdkRow | null>(null);
  const toggle = () => setHidden((h) => !h);
  const flip = (id: number) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const all = useMemo(() => bdk.map((r) => {
    const st = stagesOf(r);
    const done = st.filter((x) => x.done).length;
    const current = st.findIndex((x) => !x.done);
    return { r, st, done, pct: Math.round((done / st.length) * 100), current: current === -1 ? "selesai" : st[current].k };
  }), [bdk]);
  const funnel = STAGES.map((k, i) => ({ k, n: all.filter((x) => x.st[i].done).length }));

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = all.filter((x) => (!t || x.r.nama.toLowerCase().includes(t) || x.r.whatsapp.includes(t) || x.r.email.toLowerCase().includes(t)) && (!stage || x.current === stage));
    return list.sort((a, b) => (sort === "maju" ? b.pct - a.pct : sort === "mundur" ? a.pct - b.pct : +new Date(b.r.createdAt) - +new Date(a.r.createdAt)));
  }, [all, q, stage, sort]);
  const visible = shown.slice(0, limit);
  const filtered = Boolean(q.trim() || stage);

  return (
    <div className="dcard dark-edge min-w-0 !rounded-xl border border-slate-200/70 bg-white p-4 shadow-card">
      <button type="button" onClick={toggle} aria-expanded={!hidden} className="flex w-full items-center gap-3 text-left">
        <span className="grid h-10 w-10 shrink-0 place-items-center !rounded-xl bg-primary-50 text-primary"><Users className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[15px] font-semibold text-ink">Tracking Peserta</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-500">
            <span>{program}</span>
            <span className="rounded-md bg-primary-50 px-1.5 py-0.5 text-[10px] font-bold text-primary">{code}</span>
            <span>· {all.length} pendaftar{hidden ? " · ketuk untuk membuka" : ""}</span>
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-ink-500 transition-transform ${hidden ? "" : "rotate-180"}`} />
      </button>

      {!hidden && (<>
        <p className="mt-4 text-xs text-ink-500">Sudah sampai tahap mana tiap pendaftar yang Anda bawa, mulai dari isi form sampai konsultasi lanjutan.</p>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {funnel.map((f) => (
            <div key={f.k} className="rounded-md bg-slate-50 px-2.5 py-2"><p className="truncate text-[10.5px] text-ink-500">{f.k}</p><p className="text-base font-bold text-ink">{f.n}<span className="text-[10.5px] font-medium text-ink-500">/{all.length}</span></p></div>
          ))}
        </div>

        {all.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder="Cari nama, WhatsApp, email..." className="h-9 w-full rounded-full border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-primary" />
            </div>
            <select value={stage} onChange={(e) => { setStage(e.target.value); setLimit(PAGE); }} className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs outline-none focus:border-primary" aria-label="Filter tahap">
              <option value="">Semua tahap</option>
              {STAGES.map((k) => <option key={k} value={k}>Sedang di: {k}</option>)}
              <option value="selesai">Semua tahap selesai</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs outline-none focus:border-primary" aria-label="Urutkan">
              <option value="maju">Progres tertinggi</option>
              <option value="mundur">Progres terendah</option>
              <option value="baru">Pendaftar terbaru</option>
            </select>
          </div>
        )}

        <ul className="mt-3 space-y-2">
          {all.length === 0 && <li className="rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">Belum ada pendaftar.</li>}
          {all.length > 0 && shown.length === 0 && <li className="rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">Tidak ada pendaftar yang cocok.</li>}
          {visible.map(({ r, st, done, pct, current }) => {
            const isOpen = open.has(r.id);
            const complete = done === st.length;
            return (
              <li key={r.id} className="rounded-md border border-slate-200/80 bg-white/70">
                <button type="button" onClick={() => flip(r.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 p-3 text-left">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{r.nama}</p>
                    <p className="truncate text-[11px] text-ink-500">{current === "selesai" ? "Semua tahap selesai" : `Sekarang di tahap: ${current}`}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${complete ? "bg-emerald-500" : "bg-brand-500"}`} style={{ width: `${pct}%` }} /></div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${complete ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700"}`}>{pct}%</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-ink-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-100 p-3">
                    <ol className="grid grid-cols-3 gap-x-2 gap-y-2.5 sm:grid-cols-6">
                      {st.map((x, i) => {
                        const isi = (
                          <>
                            <div className="flex items-center gap-1.5">
                              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${x.done ? "bg-emerald-500 text-white" : x.gagal ? "bg-rose-100 text-rose-600 ring-1 ring-rose-300" : x.partial ? "bg-sky-100 text-sky-700 ring-1 ring-sky-300" : "bg-slate-100 text-slate-400"}`}>{x.done ? "✓" : x.gagal ? "✕" : i + 1}</span>
                              <span className="truncate text-[11px] font-semibold text-ink">{x.k}</span>
                              {x.detail && <ChevronRight className="h-3 w-3 shrink-0 text-primary" />}
                            </div>
                            <p className={`mt-0.5 truncate pl-[26px] text-[10.5px] ${x.done ? "text-emerald-700" : x.gagal ? "text-rose-600" : x.partial ? "text-sky-700" : "text-ink-500"}`}>{x.note}</p>
                          </>
                        );
                        return (
                          <li key={x.k} className="min-w-0">
                            {x.detail ? (
                              <button type="button" onClick={() => setDetail(r)} title="Lihat detail jadwal & hasil BP" className="-m-1 w-[calc(100%+0.5rem)] rounded-md p-1 text-left hover:bg-primary-50">{isi}</button>
                            ) : isi}
                          </li>
                        );
                      })}
                    </ol>
                    <button type="button" onClick={() => setDetail(r)} className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11px] font-semibold text-ink-700 hover:border-primary hover:text-primary">
                      <Info className="h-3.5 w-3.5" /> Lihat detail lengkap
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {shown.length > PAGE && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
            <span>Menampilkan {visible.length} dari {shown.length}{filtered ? " hasil" : " pendaftar"}</span>
            <div className="flex gap-2">
              {visible.length < shown.length && <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="h-8 rounded-full border border-slate-200 bg-white px-4 font-semibold text-ink-700 hover:border-primary hover:text-primary">Tampilkan {Math.min(PAGE, shown.length - visible.length)} lagi</button>}
              {limit > PAGE && <button type="button" onClick={() => setLimit(PAGE)} className="h-8 rounded-full px-3 font-semibold text-ink-500 hover:text-primary">Ringkas</button>}
            </div>
          </div>
        )}
      </>)}
      {detail && <DetailPeserta r={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

const samarkanEmail = (e: string) => {
  const [u, d] = e.split("@");
  return d ? `${u.slice(0, 1)}***@${d}` : e;
};
const waLink = (no: string) => `https://wa.me/${no.replace(/\D/g, "").replace(/^0/, "62")}`;

function Baris({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-3 py-2">
      <dt className="shrink-0 text-ink-500">{k}</dt>
      <dd className="min-w-0 text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

function Bagian({ ikon: Ikon, judul, children }: { ikon: typeof User; judul: string; children: React.ReactNode }) {
  return (
    <section className="mt-3">
      <h4 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-500"><Ikon className="h-3.5 w-3.5" /> {judul}</h4>
      <dl className="divide-y divide-slate-100 rounded-xl bg-white text-xs ring-1 ring-slate-200">{children}</dl>
    </section>
  );
}

/** Popup detail lengkap peserta: data diri, jadwal BP (kapan mendaftar slot), absensi & hasil BP dari admin BDK. */
function DetailPeserta({ r, onClose }: { r: BdkRow; onClose: () => void }) {
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    setSiap(true);
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  if (!siap) return null;
  const s = r.sesi;
  const kota = [r.kabupaten, r.provinsi].filter(Boolean).join(", ");
  const st = s ? STATUS_LABEL[s.status] : null;
  const suhu = s && isSuhu(s.suhu) ? SUHU_MINAT[s.suhu] : null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Detail ${r.nama}`}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-slate-50 p-4 pb-6 shadow-2xl sm:rounded-3xl">
        <button type="button" onClick={onClose} aria-label="Tutup" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white text-slate-500 shadow-sm hover:bg-slate-100"><X className="h-4 w-4" /></button>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Detail peserta</p>
        <h3 className="mt-0.5 pr-10 text-lg font-bold leading-tight text-ink">{r.nama}</h3>

        <Bagian ikon={User} judul="Data peserta">
          <Baris k="WhatsApp">
            <a href={waLink(r.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-mono text-emerald-700 hover:underline"><MessageCircle className="h-3.5 w-3.5" /> {r.whatsapp}</a>
          </Baris>
          <Baris k="Email">{r.email ? samarkanEmail(r.email) : "-"}</Baris>
          <Baris k="Kota/Kabupaten">{kota || "-"}</Baris>
          <Baris k="Pekerjaan">{r.pekerjaan || "-"}</Baris>
          <Baris k="Tanggal daftar">{fmtDateTime(r.createdAt)} WIB</Baris>
        </Bagian>

        <Bagian ikon={CalendarDays} judul="Jadwal Business Presentation">
          {s ? (
            <>
              <Baris k="Kategori">{r.posisi ? `Kategori ${r.posisi}` : "-"}</Baris>
              <Baris k="Tanggal BP">{formatTanggal(s.tanggal)}</Baris>
              <Baris k="Jam">{s.jam} WIB</Baris>
              <Baris k="Daftar jadwal pada">{s.dibuat ? `${fmtDateTime(s.dibuat)} WIB` : "-"}</Baris>
              <Baris k="Status jadwal">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st?.tone ?? "bg-slate-100 text-slate-600"}`}>{st?.label ?? s.status}</span>
              </Baris>
            </>
          ) : (
            <p className="px-3 py-3 text-ink-500">Peserta belum memilih jadwal BP.</p>
          )}
        </Bagian>

        {s && (
          <Bagian ikon={ClipboardCheck} judul="Absensi BP">
            <Baris k="Kehadiran">
              {s.kehadiran === "hadir" ? <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">Hadir BP</span>
                : s.kehadiran === "tidak_hadir" ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">Tidak hadir BP</span>
                : <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Belum diabsen</span>}
            </Baris>
            <Baris k="Diabsen">{s.absenAt ? `${fmtDateTime(s.absenAt)} WIB` : "-"}</Baris>
            {s.kehadiran === "tidak_hadir" && <Baris k="Keterangan">{s.alasan || "-"}</Baris>}
          </Bagian>
        )}

        {s?.kehadiran === "hadir" && (
          <section className="mt-3">
            <h4 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-500"><Sparkles className="h-3.5 w-3.5" /> Hasil BP</h4>
            <div className="rounded-xl bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-500">Suhu minat</span>
                {suhu ? <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${suhu.tone}`}>{suhu.ikon} {suhu.label}</span> : <span className="text-ink-500">Belum diisi</span>}
              </div>
              {suhu && <p className="mt-1 text-right text-[10.5px] text-ink-500">{suhu.ket}</p>}
              {s.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {s.tags.map((t) => <span key={t} className="rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-medium text-primary">{t}</span>)}
                </div>
              )}
              {s.catatan && <p className="mt-2 whitespace-pre-line rounded-md border-l-2 border-slate-300 bg-slate-50 px-2.5 py-1.5 italic text-ink-700">{s.catatan}</p>}
            </div>
          </section>
        )}
      </div>
    </div>,
    document.body,
  );
}
