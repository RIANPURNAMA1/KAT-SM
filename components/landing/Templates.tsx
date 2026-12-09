import type { ReactNode } from "react";
import { CalendarDays, CheckCircle2, MapPin, MonitorPlay, Sparkles } from "lucide-react";
import type { LandingContent } from "@/lib/services/landing";
import { Logo } from "@/components/shell/Logo";

export interface TemplateProps {
  c: LandingContent;
  title: string;
  /** Formulir leads (produk) atau CTA beli tiket (event). */
  action: ReactNode;
  eventInfo?: { when: string; location: string | null } | null;
}

function Paragraphs({ text, className }: { text: string; className?: string }) {
  if (!text) return null;
  return <div className={className}>{text.split(/\n{2,}/).map((p, i) => <p key={i} className="mb-3 whitespace-pre-line last:mb-0">{p}</p>)}</div>;
}

function Gallery({ images }: { images: string[] }) {
  if (!images.length) return null;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {images.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt="" className="aspect-[4/3] w-full rounded-md object-cover shadow-sm" />
      ))}
    </div>
  );
}

function Benefits({ items, icon = "text-brand-500" }: { items: string[]; icon?: string }) {
  if (!items.length) return null;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((b) => (
        <li key={b} className="flex items-start gap-2.5 rounded-md bg-white p-4 text-sm text-slate-700 shadow-sm ring-1 ring-slate-100">
          <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${icon}`} /> {b}
        </li>
      ))}
    </ul>
  );
}

function Footer() {
  return <footer className="border-t border-slate-200/70 py-8 text-center text-xs text-slate-400">© {new Date().getFullYear()} KAT SM · Seluruh hak dilindungi</footer>;
}

// ------------------------------------------------------------- BDK
export function TemplateBDK({ c, title, action }: TemplateProps) {
  return (
    <div className="min-h-screen bg-slate-50">
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-500 to-sky2-500 text-white">
        {c.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-overlay" />
        )}
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-5 md:py-20">
          <div className="md:col-span-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">🇰🇷 Bisnis di Korea</span>
            <h1 className="mt-5 text-3xl font-extrabold leading-tight md:text-5xl">{c.headline || title}</h1>
            {c.subheadline && <p className="mt-4 max-w-xl text-base text-white/85 md:text-lg">{c.subheadline}</p>}
            <div className="mt-6 flex flex-wrap gap-3 text-sm">
              {c.priceText && <span className="rounded-md bg-white px-4 py-2 font-bold text-brand-700 shadow">{c.priceText}</span>}
              {c.schedule && <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-4 py-2 font-medium backdrop-blur"><CalendarDays className="h-4 w-4" /> {c.schedule}</span>}
            </div>
          </div>
          <div id="daftar" className="md:col-span-2">
            <div className="rounded-md bg-white p-6 text-slate-800 shadow-2xl">
              <h2 className="text-lg font-bold">Formulir Pendaftaran</h2>
              <p className="mb-4 text-xs text-slate-500">Isi data Anda, invoice pembayaran langsung dibuat.</p>
              {action}
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl space-y-12 px-5 py-14">
        {c.description && (
          <div className="grid gap-6 md:grid-cols-3">
            <h2 className="text-2xl font-bold text-slate-900">Tentang Program</h2>
            <Paragraphs text={c.description} className="text-slate-600 md:col-span-2" />
          </div>
        )}
        {c.benefits.length > 0 && (
          <div>
            <h2 className="mb-5 text-2xl font-bold text-slate-900">Yang Anda Dapatkan</h2>
            <Benefits items={c.benefits} />
          </div>
        )}
        <Gallery images={c.images} />
        <div className="rounded-md bg-gradient-to-r from-brand-600 to-sky2-500 p-8 text-center text-white">
          <h3 className="text-2xl font-bold">Siap memulai?</h3>
          <a href="#daftar" className="mt-4 inline-block rounded-md bg-white px-6 py-3 text-sm font-bold text-brand-700 shadow">{c.ctaText}</a>
        </div>
      </section>
      <Footer />
    </div>
  );
}

// ------------------------------------------------------------- AJS
export function TemplateAJS({ c, title, action }: TemplateProps) {
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <a href="#daftar" className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600">{c.ctaText}</a>
      </header>
      <section className="mx-auto max-w-6xl px-5 pb-12 pt-6 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"><Sparkles className="h-3.5 w-3.5" /> Program AJS</span>
        <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 md:text-5xl">{c.headline || title}</h1>
        {c.subheadline && <p className="mx-auto mt-4 max-w-2xl text-slate-500 md:text-lg">{c.subheadline}</p>}
        {c.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.bannerUrl} alt="" className="mx-auto mt-10 max-h-[420px] w-full rounded-md object-cover shadow-xl" />
        )}
      </section>
      <section className="bg-slate-900 py-14 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">Kenapa bergabung?</h2>
            <Paragraphs text={c.description} className="mt-4 text-slate-300" />
            <ul className="mt-6 space-y-3">
              {c.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-sm text-slate-200"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" /> {b}</li>
              ))}
            </ul>
            {(c.priceText || c.schedule) && (
              <div className="mt-6 flex flex-wrap gap-3 text-sm">
                {c.priceText && <span className="rounded-md bg-emerald-500 px-4 py-2 font-bold">{c.priceText}</span>}
                {c.schedule && <span className="rounded-md bg-white/10 px-4 py-2">{c.schedule}</span>}
              </div>
            )}
          </div>
          <div id="daftar" className="rounded-md bg-white p-6 text-slate-800">
            <h3 className="mb-4 text-lg font-bold">Daftar Sekarang</h3>
            {action}
          </div>
        </div>
      </section>
      {c.images.length > 0 && <section className="mx-auto max-w-6xl px-5 py-14"><Gallery images={c.images} /></section>}
      <Footer />
    </div>
  );
}

// ------------------------------------------------------------- SEMINAR
export function TemplateSeminar({ c, title, action, eventInfo }: TemplateProps) {
  return (
    <div className="min-h-screen bg-slate-50">
      <section className="relative min-h-[460px] overflow-hidden bg-slate-900 text-white">
        {c.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/50 to-transparent" />
        <div className="relative mx-auto flex min-h-[460px] max-w-5xl flex-col justify-end px-5 pb-12">
          <span className="w-fit rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-900">SEMINAR OFFLINE</span>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight md:text-5xl">{c.headline || title}</h1>
          {c.subheadline && <p className="mt-3 max-w-2xl text-white/80">{c.subheadline}</p>}
          <div className="mt-6 flex flex-wrap gap-3 text-sm">
            {(eventInfo?.when || c.schedule) && <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-4 py-2 backdrop-blur"><CalendarDays className="h-4 w-4" /> {c.schedule || eventInfo?.when}</span>}
            {eventInfo?.location && <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-4 py-2 backdrop-blur"><MapPin className="h-4 w-4" /> {eventInfo.location}</span>}
            {c.priceText && <span className="rounded-md bg-amber-400 px-4 py-2 font-bold text-slate-900">{c.priceText}</span>}
          </div>
          <div className="mt-7">{action}</div>
        </div>
      </section>
      <section className="mx-auto max-w-5xl space-y-10 px-5 py-14">
        <Paragraphs text={c.description} className="text-lg leading-relaxed text-slate-700" />
        {c.benefits.length > 0 && (
          <div>
            <h2 className="mb-5 text-2xl font-bold text-slate-900">Materi & Keuntungan</h2>
            <Benefits items={c.benefits} icon="text-amber-500" />
          </div>
        )}
        <Gallery images={c.images} />
        <div className="rounded-md bg-white p-8 text-center shadow-sm ring-1 ring-slate-100">
          <h3 className="text-xl font-bold text-slate-900">Kursi terbatas — amankan tiket Anda</h3>
          <div className="mt-4 flex justify-center">{action}</div>
        </div>
      </section>
      <Footer />
    </div>
  );
}

// ------------------------------------------------------------- WEBINAR
export function TemplateWebinar({ c, title, action, eventInfo }: TemplateProps) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-violet-50 to-white">
      <section className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700"><MonitorPlay className="h-3.5 w-3.5" /> WEBINAR ONLINE</span>
            <h1 className="mt-5 text-3xl font-extrabold leading-tight text-slate-900 md:text-5xl">{c.headline || title}</h1>
            {c.subheadline && <p className="mt-4 text-slate-600 md:text-lg">{c.subheadline}</p>}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-md bg-white p-4 shadow-sm ring-1 ring-violet-100">
                <p className="text-xs font-semibold text-violet-500">Jadwal</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{c.schedule || eventInfo?.when || "-"}</p>
              </div>
              <div className="rounded-md bg-white p-4 shadow-sm ring-1 ring-violet-100">
                <p className="text-xs font-semibold text-violet-500">Platform</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{eventInfo?.location || "Online"}</p>
              </div>
            </div>
            {c.priceText && <p className="mt-5 text-2xl font-extrabold text-violet-700">{c.priceText}</p>}
            <div className="mt-6">{action}</div>
          </div>
          {c.bannerUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.bannerUrl} alt="" className="w-full rounded-md object-cover shadow-2xl ring-8 ring-white" />
          ) : (
            <div className="grid aspect-video place-items-center rounded-md bg-gradient-to-br from-violet-500 to-brand-500 text-white shadow-2xl"><MonitorPlay className="h-16 w-16 opacity-80" /></div>
          )}
        </div>
      </section>
      <section className="mx-auto max-w-6xl space-y-10 px-5 pb-16">
        <Paragraphs text={c.description} className="max-w-3xl text-slate-700" />
        {c.benefits.length > 0 && <Benefits items={c.benefits} icon="text-violet-500" />}
        <Gallery images={c.images} />
      </section>
      <Footer />
    </div>
  );
}

export const TEMPLATES = { BDK: TemplateBDK, AJS: TemplateAJS, SEMINAR: TemplateSeminar, WEBINAR: TemplateWebinar } as const;
