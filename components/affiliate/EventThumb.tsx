import { CalendarDays } from "lucide-react";

/** Thumbnail event 16:9; bila banner kosong tampil bingkai bawaan (gradasi + ikon kalender). */
export function EventThumb({ url, name }: { url: string | null; name: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name} className="aspect-[16/9] w-full object-cover" />;
  }
  return (
    <div role="img" aria-label={name} className="relative grid aspect-[16/9] w-full place-items-center overflow-hidden bg-gradient-to-br from-brand-50 via-sky-50 to-cyan-100">
      <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/50" />
      <span className="absolute -bottom-8 -left-4 h-20 w-20 rounded-full bg-brand-100/60" />
      <span className="relative grid h-12 w-12 place-items-center rounded-full border border-white/80 bg-white/80 text-brand-600 shadow-card sm:h-14 sm:w-14">
        <CalendarDays className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.6} />
      </span>
    </div>
  );
}
