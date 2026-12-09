"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import type { BdkRow } from "@/lib/bdk";
import { fmtDate } from "@/lib/format";
import { Card } from "@/components/ui";

const KEY = "katsm_hide_tracking";
const PAGE = 10; // jumlah pendaftar yang tampil per "Tampilkan lagi"
const isBP = (v: string) => v.trim().toLowerCase().replace(/[\s_]+/g, "-") === "business-presentation";
const STAGES = ["Isi form", "Bayar", "Video Materi", "Pilih posisi", "Jadwal BP", "Konsultasi lanjutan"];

type Stage = { k: string; done: boolean; note: string; partial?: boolean };
const stagesOf = (r: BdkRow): Stage[] => [
  { k: "Isi form", done: true, note: fmtDate(r.createdAt) },
  { k: "Bayar", done: r.bayar === "AKTIF", note: r.bayar === "AKTIF" ? "Lunas" : r.bayar === "VERIFIKASI" ? "Menunggu verifikasi" : r.bayar === "DITOLAK" ? "Ditolak" : "Belum bayar", partial: r.bayar === "VERIFIKASI" },
  { k: "Video Materi", done: r.videoSelesai, note: r.videoSelesai ? "Selesai" : r.videoPersen > 0 ? `${r.videoPersen}%` : "Belum mulai", partial: !r.videoSelesai && r.videoPersen > 0 },
  { k: "Pilih posisi", done: Boolean(r.posisi), note: r.posisi ? `Kategori ${r.posisi}` : "Belum" },
  { k: "Jadwal BP", done: Boolean(r.jadwal), note: r.jadwal ?? "Belum" },
  // Hijau hanya jika "Status Join Program" di BDK = Business Presentation.
  { k: "Konsultasi lanjutan", done: isBP(r.eventStatus), note: isBP(r.eventStatus) ? "Business Presentation" : "Belum" },
];

/** Tracking perjalanan pendaftar BDK. Aman untuk ratusan pendaftar: cari, filter tahap, urutkan, dan tampil bertahap. */
export function ParticipantTracking({ bdk, program = "Bisnis di Korea", code = "BDK" }: { bdk: BdkRow[]; program?: string; code?: string }) {
  const [hidden, setHidden] = useState(false);
  const [q, setQ] = useState("");
  const [stage, setStage] = useState(""); // "" semua | nama tahap saat ini | "selesai"
  const [sort, setSort] = useState<"maju" | "mundur" | "baru">("maju");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<Set<number>>(new Set());
  useEffect(() => { try { setHidden(localStorage.getItem(KEY) === "1"); } catch { /* abaikan */ } }, []);
  const toggle = () => setHidden((h) => { const n = !h; try { localStorage.setItem(KEY, n ? "1" : "0"); } catch { /* abaikan */ } return n; });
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
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-semibold text-slate-900">Tracking peserta · {program}<span className="rounded bg-primary/10 px-1.5 py-px text-[10px] font-bold text-primary">{code}</span><span className="text-xs font-normal text-slate-400">{all.length} pendaftar</span></h2>
          <p className="mt-0.5 text-xs text-slate-500">Sudah sampai tahap mana tiap pendaftar yang Anda bawa, mulai dari isi form sampai konsultasi lanjutan.</p>
        </div>
        <button type="button" onClick={toggle} aria-expanded={!hidden} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-ink-700 hover:border-primary hover:text-primary">
          {hidden ? "Tampilkan" : "Sembunyikan"}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${hidden ? "" : "rotate-180"}`} />
        </button>
      </div>

      {!hidden && (<>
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
                  <ol className="grid grid-cols-3 gap-x-2 gap-y-2.5 border-t border-slate-100 p-3 sm:grid-cols-6">
                    {st.map((x, i) => (
                      <li key={x.k} className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${x.done ? "bg-emerald-500 text-white" : x.partial ? "bg-sky-100 text-sky-700 ring-1 ring-sky-300" : "bg-slate-100 text-slate-400"}`}>{x.done ? "✓" : i + 1}</span>
                          <span className="truncate text-[11px] font-semibold text-ink">{x.k}</span>
                        </div>
                        <p className={`mt-0.5 truncate pl-[26px] text-[10.5px] ${x.done ? "text-emerald-700" : x.partial ? "text-sky-700" : "text-ink-500"}`}>{x.note}</p>
                      </li>
                    ))}
                  </ol>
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
    </Card>
  );
}
