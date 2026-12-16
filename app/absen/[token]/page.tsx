import { notFound } from "next/navigation";
import { CalendarDays, Clock, MapPin, QrCode } from "lucide-react";
import { eventDariToken, statusCheckin } from "@/lib/services/checkin";
import { AbsenForm } from "./AbsenForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Absensi Event", robots: { index: false, follow: false } };
export const viewport = { themeColor: "#2A5AAA" };

const tgl = (d: Date) => d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const jam = (d: Date) => d.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });

/** Halaman absensi peserta (dibuka dari scan QR di lokasi event). Tanpa header, dirancang untuk HP. */
export default async function AbsenPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ev = await eventDariToken(token);
  if (!ev) notFound();
  const st = statusCheckin(ev);
  const info = [
    { Icon: CalendarDays, text: tgl(ev.startAt) },
    { Icon: Clock, text: `${jam(ev.startAt)}${ev.endAt ? ` – ${jam(ev.endAt)}` : ""} WIB` },
    ...(ev.location ? [{ Icon: MapPin, text: ev.location }] : []),
  ];

  return (
    <div className="min-h-dvh bg-slate-50">
      {/* Bagian atas: info event di atas latar biru */}
      <section className="logo-grad-hero relative overflow-hidden px-5 pb-24 pt-[max(2.25rem,env(safe-area-inset-top))] text-white sm:rounded-b-[40px]">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <span className="absolute -right-20 -top-16 h-56 w-56 rounded-full bg-white/[.07]" />
          <span className="absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-white/[.05]" />
        </div>
        <div className="relative mx-auto max-w-md">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-white/25">
            <QrCode className="h-3.5 w-3.5" /> Absensi peserta
          </span>
          <h1 className="mt-4 text-[26px] font-bold leading-[1.15] tracking-tight">{ev.name}</h1>
          <ul className="mt-4 space-y-2 text-[14px] text-white/85">
            {info.map(({ Icon, text }) => (
              <li key={text} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-white/70" />
                <span className="leading-snug">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Kartu form menumpang di atas latar biru */}
      <main className="relative mx-auto -mt-16 max-w-md px-4 pb-10">
        {st.buka ? (
          <AbsenForm token={token} />
        ) : (
          <div className="rounded-3xl bg-white p-7 text-center shadow-[0_20px_50px_-24px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-600"><Clock className="h-7 w-7" /></span>
            <p className="mt-4 text-base font-semibold text-ink">{st.pesan}</p>
            {st.bukaPada && <p className="mt-1.5 text-sm text-ink-500">Dibuka {tgl(st.bukaPada)}, pukul {jam(st.bukaPada)} WIB.</p>}
            <p className="mt-4 text-xs text-ink-500">Butuh bantuan? Hubungi panitia di meja registrasi.</p>
          </div>
        )}
        <p className="mt-8 text-center text-[11px] text-slate-400">DSS SM · Digital Support System Sukses Mendunia</p>
      </main>
    </div>
  );
}
