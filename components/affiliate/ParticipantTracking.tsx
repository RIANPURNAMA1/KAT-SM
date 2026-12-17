"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Check, ChevronDown, ChevronRight, ClipboardCheck, Copy, Info, MapPin, MessageCircle, Navigation, Search, Sparkles, User, Users, Video, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { BdkRow } from "@/lib/bdk";
import { intlLocale } from "@/i18n/config";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/bdk-ui/jadwal-format";
import { SUHU_MINAT, isSuhu } from "@/lib/bdk-ui/hasil-bp";

const PAGE = 10; // jumlah pendaftar yang tampil per "Tampilkan lagi"
const isBP = (v: string) => v.trim().toLowerCase().replace(/[\s_]+/g, "-") === "business-presentation";
// Kunci tahap; label tampil dari program.tracking.stage.*
const STAGES = ["form", "pay", "video", "position", "bp", "consult"] as const;

type T = (key: string, values?: Record<string, string | number>) => string;
type Stage = { k: string; done: boolean; note: string; partial?: boolean; gagal?: boolean; detail?: boolean };
/** "2026-11-24" → "Selasa, 24 Nov 2026" / "Tuesday, 24 Nov 2026" (tanggal murni, tanpa pergeseran zona waktu). */
const formatTanggal = (tanggal: string, withDay: boolean, locale: string) =>
  new Date(`${tanggal}T00:00:00Z`).toLocaleDateString(intlLocale(locale), { timeZone: "UTC", weekday: withDay ? "long" : undefined, day: "numeric", month: "short", year: "numeric" });
const jadwalSingkat = (r: BdkRow, locale: string) => (r.sesi ? `${formatTanggal(r.sesi.tanggal, false, locale)} · ${r.sesi.jam}` : r.jadwal);
const stagesOf = (r: BdkRow, t: T, locale: string): Stage[] => [
  { k: "form", done: true, note: fmtDate(r.createdAt, locale) },
  { k: "pay", done: r.bayar === "AKTIF", note: r.bayar === "AKTIF" ? t("tracking.note.paid") : r.bayar === "VERIFIKASI" ? t("tracking.note.verifying") : r.bayar === "DITOLAK" ? t("tracking.note.rejected") : t("tracking.note.unpaid"), partial: r.bayar === "VERIFIKASI" },
  { k: "video", done: r.videoSelesai, note: r.videoSelesai ? t("tracking.note.done") : r.videoPersen > 0 ? `${r.videoPersen}%` : t("tracking.note.notStarted"), partial: !r.videoSelesai && r.videoPersen > 0 },
  { k: "position", done: Boolean(r.posisi), note: r.posisi ? t("tracking.category", { k: r.posisi }) : t("tracking.note.notYet") },
  { k: "bp", done: Boolean(r.jadwal || r.sesi), note: jadwalSingkat(r, locale) ?? t("tracking.note.notYet"), detail: Boolean(r.sesi) },
  // Hijau bila peserta diabsen HADIR di Business Presentation oleh admin BDK (Absensi BP).
  // Data lama tanpa absensi tetap dianggap selesai bila "Status Join Program" = Business Presentation.
  {
    k: "consult",
    done: r.sesi?.kehadiran === "hadir" || (!r.sesi?.kehadiran && isBP(r.eventStatus)),
    gagal: r.sesi?.kehadiran === "tidak_hadir",
    note: r.sesi?.kehadiran === "hadir"
      ? `${t("tracking.note.attendedBp")}${isSuhu(r.sesi.suhu) ? ` · ${SUHU_MINAT[r.sesi.suhu].ikon} ${SUHU_MINAT[r.sesi.suhu].label}` : ""}`
      : r.sesi?.kehadiran === "tidak_hadir" ? t("tracking.note.absentBp") : isBP(r.eventStatus) ? "Business Presentation" : t("tracking.note.notYet"),
    detail: Boolean(r.sesi),
  },
];

const inisial = (nama: string) => nama.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
/** Warna avatar tetap per nama (lembut, tidak mencolok). */
const WARNA_AVATAR = ["bg-sky-100 text-sky-700", "bg-emerald-100 text-emerald-700", "bg-amber-100 text-amber-800", "bg-violet-100 text-violet-700", "bg-rose-100 text-rose-700", "bg-teal-100 text-teal-700"];
const warnaInisial = (nama: string) => WARNA_AVATAR[[...nama].reduce((a, c) => a + c.charCodeAt(0), 0) % WARNA_AVATAR.length];

/** Tracking perjalanan pendaftar BDK. Aman untuk ratusan pendaftar: cari, filter tahap, urutkan, dan tampil bertahap. */
export function ParticipantTracking({ bdk, program = "Bisnis di Korea", code = "BDK" }: { bdk: BdkRow[]; program?: string; code?: string }) {
  const t = useTranslations("program");
  const locale = useLocale();
  const stageLabel = (k: string) => t(`tracking.stage.${k}`);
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
    const st = stagesOf(r, t, locale);
    const done = st.filter((x) => x.done).length;
    const current = st.findIndex((x) => !x.done);
    return { r, st, done, pct: Math.round((done / st.length) * 100), current: current === -1 ? "selesai" : st[current].k };
  }), [bdk, t, locale]);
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
          <span className="block text-[15px] font-semibold text-ink">{t("tracking.title")}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-500">
            <span>{program}</span>
            <span className="rounded-md bg-primary-50 px-1.5 py-0.5 text-[10px] font-bold text-primary">{code}</span>
            <span>· {t("tracking.count", { count: all.length })}{hidden ? ` · ${t("tracking.tapToOpen")}` : ""}</span>
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-ink-500 transition-transform ${hidden ? "" : "rotate-180"}`} />
      </button>

      {!hidden && (<>
        <p className="mt-4 text-xs text-ink-500">{t("tracking.intro")}</p>
        {/* Ringkasan per tahap: berapa pendaftar yang sudah melewati tahap itu */}
        <div className="mt-3 grid grid-cols-3 overflow-hidden rounded-xl border border-slate-200/80 sm:grid-cols-6">
          {funnel.map((f, i) => (
            <div key={f.k} className={`px-3 py-2.5 ${i % 3 !== 0 ? "border-l border-slate-200/80" : ""} ${i >= 3 ? "max-sm:border-t" : ""} sm:border-t-0 ${i > 0 ? "sm:border-l" : "sm:border-l-0"}`}>
              <p className="truncate text-[11px] text-ink-500">{stageLabel(f.k)}</p>
              <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-ink">{f.n}<span className="text-[11px] font-normal text-ink-500"> / {all.length}</span></p>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${all.length ? (f.n / all.length) * 100 : 0}%` }} /></div>
            </div>
          ))}
        </div>

        {all.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder={t("tracking.searchPlaceholder")} className="h-9 w-full rounded-full border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-primary" />
            </div>
            <select value={stage} onChange={(e) => { setStage(e.target.value); setLimit(PAGE); }} className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs outline-none focus:border-primary" aria-label={t("tracking.filterStage")}>
              <option value="">{t("tracking.allStages")}</option>
              {STAGES.map((k) => <option key={k} value={k}>{t("tracking.currentlyAt", { stage: stageLabel(k) })}</option>)}
              <option value="selesai">{t("tracking.allDone")}</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs outline-none focus:border-primary" aria-label={t("tracking.sort")}>
              <option value="maju">{t("tracking.sortHighest")}</option>
              <option value="mundur">{t("tracking.sortLowest")}</option>
              <option value="baru">{t("tracking.sortNewest")}</option>
            </select>
          </div>
        )}

        <ul className="mt-3 space-y-2">
          {all.length === 0 && <li className="rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">{t("tracking.empty")}</li>}
          {all.length > 0 && shown.length === 0 && <li className="rounded-md border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">{t("tracking.noMatch")}</li>}
          {visible.map(({ r, st, done, current }) => {
            const isOpen = open.has(r.id);
            const complete = done === st.length;
            const curIdx = st.findIndex((x) => !x.done);
            const ada = st[curIdx];
            return (
              <li key={r.id} className={`overflow-hidden rounded-xl border bg-white transition-colors ${isOpen ? "border-slate-300 shadow-sm" : "border-slate-200/80 hover:border-slate-300"}`}>
                <button type="button" onClick={() => flip(r.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-3 py-3 text-left">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${warnaInisial(r.nama)}`}>{inisial(r.nama)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink">{r.nama}</p>
                      <span className="shrink-0 text-[11px] tabular-nums text-ink-500">{done}/{st.length}</span>
                    </div>
                    <p className={`mt-0.5 truncate text-xs ${complete ? "text-emerald-700" : ada?.gagal ? "text-rose-600" : "text-ink-500"}`}>
                      {complete ? t("tracking.allDone") : <>{t("tracking.now")}: <span className="font-medium text-ink">{stageLabel(current)}</span>{ada?.note && ada.note !== t("tracking.note.notYet") ? ` · ${ada.note}` : ""}</>}
                    </p>
                    {/* Progres bersegmen: satu ruas per tahap */}
                    <div className="mt-2 flex gap-1" aria-hidden>
                      {st.map((x) => (
                        <span key={x.k} className={`h-1.5 flex-1 rounded-full ${x.done ? "bg-emerald-500" : x.gagal ? "bg-rose-400" : x.partial ? "bg-sky-400" : "bg-slate-200"}`} />
                      ))}
                    </div>
                  </div>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-ink-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-100 bg-slate-50/60 px-3 pb-3 pt-4 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] sm:gap-5">
                    {/* Timeline tahap */}
                    <ol>
                      {st.map((x, i) => {
                        const now = i === curIdx;
                        const baris = (
                          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                            <span className={`flex min-w-0 items-center gap-1.5 text-[13px] ${x.done || now ? "font-medium text-ink" : "text-ink-500"}`}>
                              <span className="truncate">{stageLabel(x.k)}</span>
                              {now && <span className="shrink-0 rounded bg-primary px-1.5 py-px text-[10px] font-semibold text-white">{t("tracking.nowBadge")}</span>}
                              {x.detail && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-primary" />}
                            </span>
                            <span className={`shrink-0 text-right text-xs ${x.done ? "text-emerald-700" : x.gagal ? "text-rose-600" : x.partial ? "text-sky-700" : "text-ink-500"}`}>{x.note}</span>
                          </div>
                        );
                        return (
                          <li key={x.k} className="relative flex gap-3 pb-3.5 last:pb-0">
                            {i < st.length - 1 && <span aria-hidden className={`absolute bottom-0 left-[11px] top-6 w-0.5 rounded-full ${x.done ? "bg-emerald-400" : "bg-slate-200"}`} />}
                            <span className={`relative z-[1] grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${x.done ? "bg-emerald-500 text-white" : x.gagal ? "bg-rose-500 text-white" : now ? "bg-white text-primary ring-2 ring-primary" : x.partial ? "bg-white text-sky-600 ring-2 ring-sky-300" : "bg-white text-slate-400 ring-1 ring-slate-200"}`}>
                              {x.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : x.gagal ? <X className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                            </span>
                            {x.detail ? (
                              <button type="button" onClick={() => setDetail(r)} title={t("tracking.viewBpDetail")} className="-my-1 flex min-w-0 flex-1 rounded-md px-1.5 py-1 text-left hover:bg-white">{baris}</button>
                            ) : <div className="flex min-w-0 flex-1 px-1.5">{baris}</div>}
                          </li>
                        );
                      })}
                    </ol>

                    {/* Lokasi BP + aksi */}
                    <div className="mt-4 space-y-2.5 sm:mt-0">
                      {r.sesi?.metode && <LokasiBP s={r.sesi} />}
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setDetail(r)} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-ink-700 transition hover:border-primary hover:text-primary">
                          <Info className="h-3.5 w-3.5" /> {t("tracking.fullDetail")}
                        </button>
                        {r.whatsapp && (
                          <a href={waLink(r.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-700">
                            <MessageCircle className="h-3.5 w-3.5" /> {t("tracking.chatWa")}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {shown.length > PAGE && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
            <span>{t(filtered ? "tracking.showingResults" : "tracking.showingSignups", { shown: visible.length, total: shown.length })}</span>
            <div className="flex gap-2">
              {visible.length < shown.length && <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="h-8 rounded-full border border-slate-200 bg-white px-4 font-semibold text-ink-700 hover:border-primary hover:text-primary">{t("tracking.showMore", { count: Math.min(PAGE, shown.length - visible.length) })}</button>}
              {limit > PAGE && <button type="button" onClick={() => setLimit(PAGE)} className="h-8 rounded-full px-3 font-semibold text-ink-500 hover:text-primary">{t("tracking.collapse")}</button>}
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

function MetodeBadge({ metode }: { metode: "online" | "offline" }) {
  const t = useTranslations("program");
  return metode === "offline" ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-700 ring-1 ring-orange-200 sm:px-2 sm:py-0.5 sm:text-[11px]"><MapPin className="h-3.5 w-3.5 sm:h-3 sm:w-3" /> {t("tracking.method.offline")}</span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700 ring-1 ring-sky-200 sm:px-2 sm:py-0.5 sm:text-[11px]"><Video className="h-3.5 w-3.5 sm:h-3 sm:w-3" /> {t("tracking.method.online")}</span>
  );
}

/** Tombol buka link + salin (link Zoom / Google Maps) yang bisa diteruskan member ke peserta. */
function LinkSalin({ href, label, tone }: { href: string; label: string; tone: "zoom" | "maps" }) {
  const [ok, setOk] = useState(false);
  const t = useTranslations("program");
  const tc = useTranslations("common");
  const salin = async () => {
    try { await navigator.clipboard.writeText(href); setOk(true); setTimeout(() => setOk(false), 1600); } catch { /* clipboard ditolak browser */ }
  };
  const warna = tone === "zoom" ? "bg-sky-600 hover:bg-sky-700" : "bg-orange-500 hover:bg-orange-600";
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <a href={href} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition active:scale-95 sm:py-1 sm:text-[11px] ${warna}`}>
        {tone === "zoom" ? <Video className="h-3.5 w-3.5" /> : <Navigation className="h-3.5 w-3.5" />} {label}
      </a>
      <button type="button" onClick={salin} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-slate-200 transition hover:bg-slate-50 active:scale-95 sm:py-1 sm:text-[11px]">
        {ok ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {ok ? tc("copied") : t("tracking.copyLink")}
      </button>
    </span>
  );
}

/** Ringkasan tempat BP di daftar tracking: Zoom (online) atau nama tempat + alamat (offline), sesuai slot pilihan peserta. */
function LokasiBP({ s, className = "" }: { s: NonNullable<BdkRow["sesi"]>; className?: string }) {
  const t = useTranslations("program");
  const locale = useLocale();
  if (s.metode === "offline") {
    return (
      <div className={`flex items-start gap-2.5 rounded-xl bg-orange-50/70 p-2.5 ring-1 ring-orange-100 ${className}`}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-orange-600 shadow-sm"><MapPin className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wide text-orange-700">{t("tracking.bpOffline")} · {formatTanggal(s.tanggal, false, locale)} · {s.jam} WIB</p>
          <p className="mt-0.5 text-[13px] font-semibold leading-snug text-ink">{s.lokasiNama || t("tracking.noLocation")}</p>
          {s.lokasiAlamat && <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-ink-700">{s.lokasiAlamat}</p>}
          {s.mapsLink && <div className="mt-2"><LinkSalin href={s.mapsLink} label="Google Maps" tone="maps" /></div>}
        </div>
      </div>
    );
  }
  return (
    <div className={`flex items-start gap-2.5 rounded-xl bg-sky-50/70 p-2.5 ring-1 ring-sky-100 ${className}`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-sky-600 shadow-sm"><Video className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wide text-sky-700">{t("tracking.bpOnline")} · {formatTanggal(s.tanggal, false, locale)} · {s.jam} WIB</p>
        {s.zoomLink ? (
          <div className="mt-1.5"><LinkSalin href={s.zoomLink} label={t("tracking.openZoom")} tone="zoom" /></div>
        ) : (
          <p className="mt-0.5 text-[12px] text-ink-500">{t("tracking.noZoom")}</p>
        )}
      </div>
    </div>
  );
}

function Baris({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-baseline gap-3 px-3.5 py-2.5 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:py-2">
      <dt className="text-[13px] leading-snug text-ink-500 sm:text-xs">{k}</dt>
      <dd className="break-words text-sm font-semibold leading-snug text-ink sm:text-xs sm:font-medium">{children}</dd>
    </div>
  );
}

function Bagian({ ikon: Ikon, judul, children }: { ikon: typeof User; judul: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 sm:mt-3">
      <h4 className="mb-2 flex items-center gap-1.5 px-0.5 text-xs font-bold uppercase tracking-wide text-ink-500 sm:mb-1.5 sm:text-[11px]"><Ikon className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> {judul}</h4>
      <dl className="divide-y divide-slate-100 rounded-2xl bg-white ring-1 ring-slate-200 sm:rounded-xl">{children}</dl>
    </section>
  );
}

/** Popup detail lengkap peserta: data diri, jadwal BP (kapan mendaftar slot), absensi & hasil BP dari admin BDK. */
function DetailPeserta({ r, onClose }: { r: BdkRow; onClose: () => void }) {
  const t = useTranslations("program");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [siap, setSiap] = useState(false);
  const [keluar, setKeluar] = useState(false); // animasi tutup sedang berjalan
  const [geser, setGeser] = useState(0); // jarak tarik ke bawah (px) saat drag-to-close
  const [drag, setDrag] = useState(false);
  const awal = useRef<{ y: number; t: number } | null>(null);
  const keluarRef = useRef(false);

  const tutup = useCallback(() => {
    if (keluarRef.current) return;
    keluarRef.current = true;
    setDrag(false);
    setKeluar(true);
    window.setTimeout(onClose, 300);
  }, [onClose]);

  useEffect(() => {
    setSiap(true);
    const k = (e: KeyboardEvent) => e.key === "Escape" && tutup();
    window.addEventListener("keydown", k);
    const ov = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // kunci scroll halaman di belakang
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ov; };
  }, [tutup]);

  // Tarik handle/header ke bawah untuk menutup (mobile)
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" || (e.target as HTMLElement).closest("button")) return;
    awal.current = { y: e.clientY, t: Date.now() };
    setDrag(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!awal.current) return;
    const d = e.clientY - awal.current.y;
    setGeser(d > 0 ? d : d * 0.15); // tarik ke atas diberi hambatan
  };
  const onUp = (e: React.PointerEvent) => {
    if (!awal.current) return;
    const d = e.clientY - awal.current.y;
    const v = d / Math.max(1, Date.now() - awal.current.t);
    awal.current = null;
    setDrag(false);
    if (d > 110 || v > 0.6) tutup();
    else setGeser(0);
  };

  if (!siap) return null;
  const s = r.sesi;
  const kota = [r.kabupaten, r.provinsi].filter(Boolean).join(", ");
  const st0 = s ? STATUS_LABEL[s.status] : null;
  const st = st0 && s ? { ...st0, label: t.has(`tracking.scheduleStatus.${s.status}`) ? t(`tracking.scheduleStatus.${s.status}`) : st0.label } : null;
  const suhu = s && isSuhu(s.suhu) ? SUHU_MINAT[s.suhu] : null;
  const inisial = r.nama.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  const desktop = typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches;
  const gayaPanel: React.CSSProperties = keluar
    ? desktop ? { opacity: 0, transform: "translate3d(0,12px,0) scale(.96)" } : { transform: "translate3d(0,100%,0)" }
    : geser ? { transform: `translate3d(0,${geser}px,0)` } : {};

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={t("tracking.detailAria", { name: r.nama })}>
      <div className="sheet-backdrop absolute inset-0 bg-slate-900/55 backdrop-blur-[2px]" style={{ opacity: keluar ? 0 : geser > 0 ? Math.max(0.35, 1 - geser / 500) : 1 }}
        onMouseDown={tutup} aria-hidden="true" />
      <div className={`sheet-panel relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-slate-50 shadow-[0_-12px_40px_-12px_rgba(15,23,42,0.35)] sm:max-h-[90vh] sm:max-w-md sm:rounded-3xl sm:shadow-2xl ${drag ? "is-dragging" : ""}`}
        style={gayaPanel}>
        <div className="relative z-10 touch-none select-none border-b border-slate-200/70 bg-white px-5 pb-4 pt-2.5 sm:touch-auto sm:pt-5"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
          <button type="button" onClick={tutup} aria-label={tc("close")} className="absolute right-4 top-6 grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 active:scale-90 sm:right-3 sm:top-3 sm:h-8 sm:w-8"><X className="h-[18px] w-[18px] sm:h-4 sm:w-4" /></button>
          <div className="flex items-center gap-3 pr-11">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-brand-500 text-base font-bold text-white shadow-md shadow-primary/25">{inisial}</div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("tracking.detailTitle")}</p>
              <h3 className="break-words text-lg font-bold leading-tight text-ink">{r.nama}</h3>
              {st && <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.tone}`}>{st.label}</span>}
            </div>
          </div>
        </div>
        <div className="sheet-items flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-1">

        <Bagian ikon={User} judul={t("tracking.section.data")}>
          <Baris k="WhatsApp">
            <a href={waLink(r.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-mono text-emerald-700 hover:underline"><MessageCircle className="h-3.5 w-3.5" /> {r.whatsapp}</a>
          </Baris>
          <Baris k={t("tracking.field.email")}>{r.email ? samarkanEmail(r.email) : "-"}</Baris>
          <Baris k={t("tracking.field.city")}>{kota || "-"}</Baris>
          <Baris k={t("tracking.field.job")}>{r.pekerjaan || "-"}</Baris>
          <Baris k={t("tracking.field.signupDate")}>{fmtDateTime(r.createdAt, locale)} WIB</Baris>
        </Bagian>

        <Bagian ikon={CalendarDays} judul={t("tracking.section.bp")}>
          {s ? (
            <>
              <Baris k={t("tracking.field.category")}>{r.posisi ? t("tracking.category", { k: r.posisi }) : "-"}</Baris>
              <Baris k={t("tracking.field.bpDate")}>{formatTanggal(s.tanggal, true, locale)}</Baris>
              <Baris k={t("tracking.field.time")}>{s.jam} WIB</Baris>
              {s.metode && (
                <Baris k={t("tracking.field.method")}>
                  <MetodeBadge metode={s.metode} />
                </Baris>
              )}
              {s.metode === "online" && (
                <Baris k={t("tracking.field.zoomLink")}>
                  {s.zoomLink ? <LinkSalin href={s.zoomLink} label={t("tracking.openZoom")} tone="zoom" /> : <span className="font-normal text-ink-500">{t("tracking.notShared")}</span>}
                </Baris>
              )}
              {s.metode === "offline" && (
                <>
                  <Baris k={t("tracking.field.place")}>{s.lokasiNama || "-"}</Baris>
                  <Baris k={t("tracking.field.address")}><span className="whitespace-pre-line font-medium">{s.lokasiAlamat || "-"}</span></Baris>
                  {s.mapsLink && (
                    <Baris k={t("tracking.field.map")}>
                      <LinkSalin href={s.mapsLink} label={t("tracking.openMaps")} tone="maps" />
                    </Baris>
                  )}
                </>
              )}
              <Baris k={t("tracking.field.bookedAt")}>{s.dibuat ? `${fmtDateTime(s.dibuat, locale)} WIB` : "-"}</Baris>
              <Baris k={t("tracking.field.scheduleStatus")}>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold sm:px-2 sm:py-0.5 sm:text-[11px] ${st?.tone ?? "bg-slate-100 text-slate-600"}`}>{st?.label ?? s.status}</span>
              </Baris>
            </>
          ) : (
            <p className="px-3 py-3 text-ink-500">{t("tracking.noSchedule")}</p>
          )}
        </Bagian>

        {s && (
          <Bagian ikon={ClipboardCheck} judul={t("tracking.section.attendance")}>
            <Baris k={t("tracking.field.attendance")}>
              {s.kehadiran === "hadir" ? <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-semibold sm:px-2 sm:py-0.5 sm:text-[11px] text-white">{t("tracking.note.attendedBp")}</span>
                : s.kehadiran === "tidak_hadir" ? <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold sm:px-2 sm:py-0.5 sm:text-[11px] text-rose-700">{t("tracking.note.absentBp")}</span>
                : <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold sm:px-2 sm:py-0.5 sm:text-[11px] text-amber-700">{t("tracking.notRecorded")}</span>}
            </Baris>
            <Baris k={t("tracking.field.recordedAt")}>{s.absenAt ? `${fmtDateTime(s.absenAt, locale)} WIB` : "-"}</Baris>
            {s.kehadiran === "tidak_hadir" && <Baris k={t("tracking.field.reason")}>{s.alasan || "-"}</Baris>}
          </Bagian>
        )}

        {s?.kehadiran === "hadir" && (
          <section className="mt-4 sm:mt-3">
            <h4 className="mb-2 flex items-center gap-1.5 px-0.5 text-xs font-bold uppercase tracking-wide text-ink-500 sm:mb-1.5 sm:text-[11px]"><Sparkles className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> {t("tracking.section.result")}</h4>
            <div className="space-y-3 rounded-2xl bg-white px-3.5 py-3 ring-1 ring-slate-200 sm:space-y-2 sm:rounded-xl sm:px-3 sm:py-2.5">
              <div>
                <p className="text-[13px] text-ink-500 sm:text-xs">{t("tracking.field.interest")}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {suhu ? <span className={`rounded-full px-3 py-1 text-[13px] font-bold ring-1 sm:px-2.5 sm:py-0.5 sm:text-[11px] ${suhu.tone}`}>{suhu.ikon} {suhu.label}</span> : <span className="text-sm text-ink-500 sm:text-xs">{t("tracking.notFilled")}</span>}
                </div>
                {suhu && s && <p className="mt-1.5 text-[13px] leading-snug text-ink-700 sm:text-[11px] sm:text-ink-500">{t(`tracking.suhu.${s.suhu}`)}</p>}
              </div>
              {s.tags.length > 0 && (
                <div>
                  <p className="text-[13px] text-ink-500 sm:text-xs">{t("tracking.field.tags")}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5 sm:gap-1">
                    {s.tags.map((t) => <span key={t} className="rounded-full bg-primary-50 px-2.5 py-1 text-[13px] font-medium text-primary sm:px-2 sm:py-0.5 sm:text-[11px]">{t}</span>)}
                  </div>
                </div>
              )}
              {s.catatan && (
                <div>
                  <p className="text-[13px] text-ink-500 sm:text-xs">{t("tracking.field.adminNote")}</p>
                  <p className="mt-1 whitespace-pre-line break-words rounded-lg border-l-2 border-slate-300 bg-slate-50 px-3 py-2 text-sm italic leading-relaxed text-ink-700 sm:text-xs">{s.catatan}</p>
                </div>
              )}
            </div>
          </section>
        )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
