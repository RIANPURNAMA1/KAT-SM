"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

/** Carousel geser (scroll-snap) dengan titik indikator, ala kartu "Special Offers". */
export function HighlightCarousel({ children }: { children: ReactNode }) {
  const t = useTranslations("dashboard.misc");
  const slides = Children.toArray(children);
  const ref = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, []);
  // Geser otomatis tiap 4 dtk (berputar); berhenti sementara saat disentuh/di-hover, lanjut 6 dtk setelahnya.
  const paused = useRef(0);
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    const hold = () => { paused.current = Date.now() + 6000; };
    el.addEventListener("pointerdown", hold); el.addEventListener("wheel", hold, { passive: true }); el.addEventListener("touchmove", hold, { passive: true });
    const t = setInterval(() => {
      if (Date.now() < paused.current || document.hidden) return;
      const w = Math.max(1, el.clientWidth);
      const next = (Math.round(el.scrollLeft / w) + 1) % slides.length;
      el.scrollTo({ left: next * w, behavior: "smooth" });
    }, 4000);
    return () => { clearInterval(t); el.removeEventListener("pointerdown", hold); el.removeEventListener("wheel", hold); el.removeEventListener("touchmove", hold); };
  }, [slides.length]);
  const go = (i: number) => { paused.current = Date.now() + 6000; ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: "smooth" }); };
  return (
    <div>
      <div ref={ref} className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto">
        {slides.map((s, i) => <div key={i} className="w-full shrink-0 snap-center">{s}</div>)}
      </div>
      {slides.length > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {slides.map((_, i) => (
            <button key={i} type="button" onClick={() => go(i)} aria-label={t("slide", { n: i + 1 })}
              className={`h-2 rounded-full transition-all duration-300 ${i === idx ? "w-5 bg-primary" : "w-2 bg-slate-200"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
