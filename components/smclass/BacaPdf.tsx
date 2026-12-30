"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PDFDocumentProxy } from "pdfjs-dist";

/** Pembaca e-book di dalam sistem. PDF digambar sendiri karena browser HP umumnya tidak bisa menampilkan PDF di halaman. */
export function BacaPdf({ url, title }: { url: string; title: string }) {
  const t = useTranslations("tools.smClass");
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [rasio, setRasio] = useState(1.414);
  const [gagal, setGagal] = useState(false);
  const [coba, setCoba] = useState(0);
  const [hal, setHal] = useState(1);
  const wadah = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let batal = false; let tugas: { destroy: () => Promise<void> } | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
        const muat = pdfjs.getDocument({ url, isEvalSupported: false }); tugas = muat;
        const d = await muat.promise, v = (await d.getPage(1)).getViewport({ scale: 1 });
        if (!batal) { setRasio(v.height / v.width); setDoc(d as unknown as PDFDocumentProxy); }
      } catch (e) { if (!batal) { console.error("[e-book]", e); setGagal(true); } }
    })();
    return () => { batal = true; tugas?.destroy().catch(() => {}); };
  }, [url, coba]);

  if (gagal) return (
    <div className="rounded-[20px] border border-slate-200/80 bg-white p-8 text-center shadow-card">
      <p className="text-sm text-ink-500">{t("ebookFailed")}</p>
      <button type="button" onClick={() => { setGagal(false); setCoba((n) => n + 1); }} className="mt-3 h-10 rounded-full bg-primary px-5 text-sm font-semibold text-white">{t("retry")}</button>
    </div>
  );
  if (!doc) return <div className="grid h-64 place-items-center rounded-[20px] border border-slate-200/80 bg-white text-ink-500"><span className="flex items-center gap-2 text-sm"><Loader2 className="h-5 w-5 animate-spin" /> {t("ebookLoading")}</span></div>;
  return (
    <div className="overflow-hidden rounded-[20px] border border-slate-200/80 bg-white shadow-card">
      <p aria-live="polite" className="border-b border-slate-200/80 px-4 py-2.5 text-center text-xs font-semibold text-ink-500">{t("page", { n: hal, total: doc.numPages })}</p>
      <div ref={wadah} role="region" aria-label={title} tabIndex={0} className="max-h-[75vh] space-y-2 overflow-y-auto bg-slate-100 p-2">
        {Array.from({ length: doc.numPages }, (_, i) => <Halaman key={i} doc={doc} n={i + 1} rasio={rasio} wadah={wadah} onLihat={setHal} />)}
      </div>
    </div>
  );
}

/** Satu halaman; baru digambar saat mendekati layar, dan dilepas lagi saat jauh supaya memori HP tetap ringan. */
function Halaman({ doc, n, rasio, wadah, onLihat }: { doc: PDFDocumentProxy; n: number; rasio: number; wadah: React.RefObject<HTMLDivElement | null>; onLihat: (n: number) => void }) {
  const kotak = useRef<HTMLDivElement>(null), kanvas = useRef<HTMLCanvasElement>(null);
  const [dekat, setDekat] = useState(false);
  const [r, setR] = useState(rasio);
  useEffect(() => {
    const el = kotak.current; if (!el) return;
    const a = new IntersectionObserver(([e]) => setDekat(e.isIntersecting), { root: wadah.current, rootMargin: "100% 0px" });
    const b = new IntersectionObserver(([e]) => { if (e.isIntersecting) onLihat(n); }, { root: wadah.current, rootMargin: "-45% 0px -45% 0px" });
    a.observe(el); b.observe(el);
    return () => { a.disconnect(); b.disconnect(); };
  }, [n, wadah, onLihat]);
  useEffect(() => {
    if (!dekat) return;
    let batal = false; let gambar: { cancel: () => void; promise: Promise<unknown> } | null = null;
    (async () => {
      const p = await doc.getPage(n); const c = kanvas.current, k = kotak.current;
      if (batal || !c || !k) return;
      const asli = p.getViewport({ scale: 1 }); setR(asli.height / asli.width);
      const v = p.getViewport({ scale: (k.clientWidth / asli.width) * Math.min(window.devicePixelRatio || 1, 2) });
      c.width = Math.floor(v.width); c.height = Math.floor(v.height);
      gambar = p.render({ canvasContext: c.getContext("2d")!, viewport: v });
      await gambar.promise;
    })().catch(() => {});
    return () => { batal = true; gambar?.cancel(); };
  }, [dekat, doc, n]);
  return <div ref={kotak} data-halaman={n} className="w-full bg-white shadow-card" style={{ aspectRatio: `1 / ${r}` }}>{dekat && <canvas ref={kanvas} className="h-full w-full" />}</div>;
}
