"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Loader2, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { cn } from "@/lib/utils";

const ZOOM = [0.75, 1, 1.25, 1.5, 2, 2.5];

/**
 * Ruang baca e-book SM-Class: satu halaman per layar, zoom, sebelumnya/berikutnya (juga geser di HP & tombol panah),
 * dan posisi baca tersimpan otomatis ke akun. Halaman terakhir = buku selesai.
 * PDF digambar ke kanvas dengan pdf.js; tidak ada tombol unduh, cetak, atau buka di tab lain.
 */
export function BacaBuku({ id, url, title, mulai, selesai: sudahSelesai, kembali }: { id: number; url: string; title: string; mulai: number; selesai: boolean; kembali: string }) {
  const t = useTranslations("tools.smClass");
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [gagal, setGagal] = useState(false);
  const [coba, setCoba] = useState(0);
  const [hal, setHal] = useState(Math.max(1, mulai));
  const [zoom, setZoom] = useState(1);
  const [memuat, setMemuat] = useState(true);
  const [selesai, setSelesai] = useState(sudahSelesai);
  const [rasio, setRasio] = useState(1.414);
  const wadah = useRef<HTMLDivElement>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);
  const tersimpan = useRef(mulai);
  const ruang = useRef<HTMLElement>(null);
  const awal = useRef(true);
  const [petunjuk, setPetunjuk] = useState(false);

  // Muat dokumen.
  useEffect(() => {
    let batal = false; let tugas: { destroy: () => Promise<void> } | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
        const muat = pdfjs.getDocument({ url, isEvalSupported: false }); tugas = muat;
        const d = await muat.promise;
        if (batal) return;
        setDoc(d as unknown as PDFDocumentProxy);
        setHal((h) => Math.min(Math.max(1, h), d.numPages));
      } catch (e) { if (!batal) { console.error("[e-book]", e); setGagal(true); } }
    })();
    return () => { batal = true; tugas?.destroy().catch(() => {}); };
  }, [url, coba]);

  // Gambar halaman aktif selebar wadah × zoom (tajam di layar retina).
  useEffect(() => {
    if (!doc) return;
    let batal = false; let gambar: RenderTask | null = null;
    setMemuat(true);
    (async () => {
      const p = await doc.getPage(hal); const c = kanvas.current, w = wadah.current;
      if (batal || !c || !w) return;
      const asli = p.getViewport({ scale: 1 });
      setRasio(asli.height / asli.width);
      // Ukuran 100% = satu halaman utuh pas di kotak viewer (lebar dan tinggi); zoom memperbesar dari situ.
      const pas = Math.min((w.clientWidth - 16) / asli.width, (w.clientHeight - 16) / asli.height);
      const lebar = asli.width * pas * zoom, dpr = Math.min(window.devicePixelRatio || 1, 2);
      const v = p.getViewport({ scale: (lebar / asli.width) * dpr });
      c.width = Math.floor(v.width); c.height = Math.floor(v.height);
      c.style.width = `${Math.floor(lebar)}px`;
      gambar = p.render({ canvasContext: c.getContext("2d")!, viewport: v, canvas: c } as Parameters<typeof p.render>[0]);
      await gambar.promise;
      if (!batal) { setMemuat(false); w.scrollTo({ top: 0, left: 0 }); }
    })().catch(() => {});
    return () => { batal = true; gambar?.cancel(); };
  }, [doc, hal, zoom]);

  // Saat pindah halaman, bawa ruang baca ke layar kalau sudah tergulir keluar (HP).
  useEffect(() => {
    if (awal.current) { awal.current = false; return; }
    const r = ruang.current?.getBoundingClientRect();
    if (r && Math.abs(r.top - (window.innerWidth < 1024 ? 76 : 16)) > 24) ruang.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hal]);

  // Petunjuk singkat bahwa halaman yang diperbesar bisa digeser.
  useEffect(() => {
    if (zoom <= 1) { setPetunjuk(false); return; }
    setPetunjuk(true);
    const j = setTimeout(() => setPetunjuk(false), 2500);
    return () => clearTimeout(j);
  }, [zoom]);

  // Simpan posisi (tertunda sebentar supaya membalik cepat tidak mengirim banyak permintaan).
  const kirim = useCallback((p: number, n: number) => {
    if (p === tersimpan.current && p < n) return;
    tersimpan.current = p;
    fetch("/api/member/posisi-baca", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ m: id, p, n }) })
      .then((r) => r.json()).then((r: { selesai?: boolean }) => { if (r.selesai) setSelesai(true); }).catch(() => {});
  }, [id]);
  useEffect(() => {
    if (!doc) return;
    const jeda = setTimeout(() => kirim(hal, doc.numPages), hal === doc.numPages ? 0 : 800);
    return () => clearTimeout(jeda);
  }, [doc, hal, kirim]);

  const total = doc?.numPages ?? 0;
  const ke = useCallback((n: number) => setHal((h) => Math.min(Math.max(1, n), total || h)), [total]);

  // Panah kiri/kanan di keyboard.
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input, textarea")) return;
      if (e.key === "ArrowRight") ke(hal + 1);
      if (e.key === "ArrowLeft") ke(hal - 1);
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, [hal, ke]);

  // Geser kiri/kanan di HP (hanya saat tidak diperbesar).
  const sentuh = useRef<{ x: number; y: number } | null>(null);
  const mulaiGeser = (e: React.TouchEvent) => { sentuh.current = zoom === 1 && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
  const akhirGeser = (e: React.TouchEvent) => {
    const s = sentuh.current; sentuh.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) ke(hal + (dx < 0 ? 1 : -1));
  };

  if (gagal) return (
    <div className="rounded-[18px] border border-slate-200/80 bg-white p-6 text-center shadow-card">
      <p className="text-[13px] text-ink-500">{t("ebookFailed")}</p>
      <button type="button" onClick={() => { setGagal(false); setCoba((n) => n + 1); }} className="mt-3 h-10 rounded-full bg-primary px-5 text-sm font-semibold text-white">{t("retry")}</button>
    </div>
  );

  const pct = total ? (selesai ? 100 : Math.round((hal / total) * 100)) : 0;
  const zi = ZOOM.indexOf(zoom);
  const tombol = "grid h-9 min-w-9 place-items-center rounded-xl bg-brand-50 px-2 text-[12px] font-semibold text-brand-600 transition active:scale-95 disabled:opacity-40";

  return (
    <div className="space-y-3">
      {/* Progres membaca */}
      <section className="rounded-[18px] border border-slate-200/80 bg-white p-4 shadow-card">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[14.5px] font-semibold text-ink">{t("readingProgress")}</h2>
          <span className="text-[13px] font-bold text-primary">{pct}%</span>
        </div>
        <span role="progressbar" aria-label={t("readingProgress")} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-200">
          <span className="block h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </span>
        <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-ink-500">
          {selesai && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
          {selesai ? t("bookFinished") : total ? t("page", { n: hal, total }) : t("ebookLoading")}
        </p>
      </section>

      {/* Ruang baca */}
      <section ref={ruang} className="scroll-mt-[76px] overflow-hidden rounded-[18px] border border-slate-200/80 bg-white shadow-card lg:scroll-mt-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
          <span className="flex min-w-0 items-center gap-2">
            <Link href={kembali} aria-label={t("backToList")} title={t("backToList")} className={tombol}><ArrowLeft className="h-4 w-4" /></Link>
            <span aria-live="polite" className="truncate text-[12.5px] font-semibold text-ink">{total ? t("pageShort", { n: hal, total }) : "…"}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <button type="button" onClick={() => setZoom(ZOOM[Math.max(0, zi - 1)])} disabled={zi <= 0} aria-label={t("zoomOut")} className={tombol}><Minus className="h-4 w-4" /></button>
            <button type="button" onClick={() => setZoom(ZOOM[Math.min(ZOOM.length - 1, zi + 1)])} disabled={zi >= ZOOM.length - 1} aria-label={t("zoomIn")} className={tombol}><Plus className="h-4 w-4" /></button>
            <button type="button" onClick={() => setZoom(1)} aria-label={t("zoomReset")} className={cn(tombol, "w-12")}>{Math.round(zoom * 100)}%</button>
          </span>
        </div>
        <div ref={wadah} role="region" aria-label={title} tabIndex={0} onTouchStart={mulaiGeser} onTouchEnd={akhirGeser} onContextMenu={(e) => e.preventDefault()}
          className="relative h-[calc(100dvh-300px)] min-h-[320px] overflow-auto overscroll-contain bg-slate-100 outline-none [-webkit-touch-callout:none] lg:h-[75vh]">
          <div className={cn("min-h-full p-2", zoom <= 1 && "flex items-center justify-center")}>
            <canvas ref={kanvas} className="mx-auto block select-none rounded-[3px] bg-white shadow-[0_1px_4px_rgba(15,23,42,.12)]" style={!doc ? { width: "100%", aspectRatio: `1 / ${rasio}` } : undefined} />
          </div>
          {petunjuk && <span className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center"><span className="rounded-full bg-slate-900/75 px-3 py-1.5 text-[12px] font-medium text-white">{t("panHint")}</span></span>}
          {(memuat || !doc) && <span className="absolute inset-0 grid place-items-center"><span className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[12px] text-ink-500 shadow-card"><Loader2 className="h-4 w-4 animate-spin" />{t("ebookLoading")}</span></span>}
        </div>
      </section>

      {/* Navigasi halaman: menempel di atas menu bawah HP supaya selalu terjangkau. */}
      <nav className="sticky bottom-[calc(104px+env(safe-area-inset-bottom))] z-40 flex items-center gap-2 rounded-[18px] border border-slate-200/80 bg-white/95 p-2 shadow-soft backdrop-blur lg:bottom-4">
        <button type="button" onClick={() => ke(hal - 1)} disabled={!total || hal <= 1} className="flex h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-brand-50 text-[13.5px] font-semibold text-brand-600 transition active:scale-[.98] disabled:opacity-40"><ChevronLeft className="h-[18px] w-[18px]" />{t("prevPage")}</button>
        <span className="w-[72px] shrink-0 text-center text-[13px] font-semibold tabular-nums text-ink">{total ? `${hal} / ${total}` : "…"}</span>
        <button type="button" onClick={() => ke(hal + 1)} disabled={!total || hal >= total} className="flex h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-primary text-[13.5px] font-semibold text-white transition active:scale-[.98] disabled:opacity-40">{t("nextPage")}<ChevronRight className="h-[18px] w-[18px]" /></button>
      </nav>
      <p className="text-center text-[11.5px] text-ink-500">{t("autoSaved")}</p>
    </div>
  );
}
