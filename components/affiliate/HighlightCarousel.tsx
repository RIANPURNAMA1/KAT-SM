"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/** Carousel geser (scroll-snap) dengan titik indikator, ala kartu "Special Offers". */
export function HighlightCarousel({ children }: { children: ReactNode }) {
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
  const go = (i: number) => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: "smooth" });
  return (
    <div>
      <div ref={ref} className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto">
        {slides.map((s, i) => <div key={i} className="w-full shrink-0 snap-center">{s}</div>)}
      </div>
      {slides.length > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {slides.map((_, i) => (
            <button key={i} type="button" onClick={() => go(i)} aria-label={`Slide ${i + 1}`}
              className={`h-2 rounded-full transition-all ${i === idx ? "w-2 bg-primary" : "w-2 bg-slate-200"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
