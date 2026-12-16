"use client";

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AlertTriangle, BellRing, CalendarClock, Check, Loader2, MapPin, Printer, Users, X } from "lucide-react";
import { upcomingEventsReport, type UpcomingReport } from "@/app/admin/events/actions";
import { btnClass } from "@/components/ui";

const waktu = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Tombol "Cek event mendekati tanggal": panel event ≤ 7 hari + cek kesiapan, sekaligus membuat notifikasi admin. */
export function UpcomingEventsCheck() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<UpcomingReport | null>(null);
  const [pending, start] = useTransition();

  const cek = () => { setOpen(true); setData(null); start(async () => setData(await upcomingEventsReport())); };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  return (
    <>
      <button type="button" onClick={cek} className={btnClass("secondary", "md")}>
        <CalendarClock className="h-4 w-4" /> Cek event mendekati tanggal
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Event mendekati tanggal">
          <div className="sheet-backdrop absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="sheet-panel relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-2xl sm:rounded-2xl">
            <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-slate-900">Event mendekati tanggal</h3>
                <p className="mt-0.5 text-xs text-slate-500">Sedang berlangsung atau mulai dalam 7 hari ke depan, beserta cek kesiapan.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>

            <div className="flex-1 overflow-y-auto bg-slate-50/70 px-5 py-4">
              {(pending || !data) && (
                <p className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Memeriksa event...</p>
              )}
              {data && !data.ok && <p className="py-12 text-center text-sm text-rose-600">{data.error}</p>}
              {data?.ok && (
                <>
                  {data.notified > 0 && (
                    <p className="mb-3 flex items-center gap-2 rounded-lg bg-brand-500/10 px-3 py-2 text-xs font-medium text-brand-700">
                      <BellRing className="h-3.5 w-3.5" /> {data.notified} notifikasi pengingat dibuat di menu Notifikasi.
                    </p>
                  )}
                  {data.events.length === 0 ? (
                    <div className="py-12 text-center">
                      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600"><Check className="h-6 w-6" /></span>
                      <p className="mt-3 text-sm font-semibold text-slate-800">Tidak ada event dalam 7 hari ke depan</p>
                      <p className="mt-1 text-xs text-slate-500">Hanya event berstatus Dipublikasikan yang diperiksa.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {data.events.map((e) => {
                        const masalah = e.checks.filter((c) => !c.ok || c.warn).length;
                        return (
                          <article key={e.id} className="rounded-xl border border-slate-200 bg-white">
                            <div className="flex flex-wrap items-start gap-3 border-b border-slate-100 px-4 py-3">
                              <div className="min-w-0 flex-1">
                                <Link href={`/admin/events/${e.id}`} className="font-semibold text-slate-900 hover:text-brand-600">{e.name}</Link>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                                  <span>{waktu(e.startAt)} WIB</span>
                                  {e.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{e.location}</span>}
                                </p>
                              </div>
                              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${e.berlangsung ? "bg-emerald-50 text-emerald-700" : e.sisa === "Hari ini" || e.sisa === "Besok" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{e.sisa}</span>
                            </div>

                            <ul className="space-y-1.5 px-4 py-3">
                              {e.checks.map((c) => (
                                <li key={c.name} className="flex items-start gap-2 text-[13px]">
                                  {c.ok && !c.warn
                                    ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    : <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${c.ok || c.warn ? "text-amber-500" : "text-rose-500"}`} />}
                                  <span className="w-28 shrink-0 text-slate-500">{c.name}</span>
                                  <span className={`min-w-0 ${c.ok && !c.warn ? "text-slate-700" : "font-medium text-slate-900"}`}>{c.text}</span>
                                </li>
                              ))}
                            </ul>

                            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3">
                              <span className={`mr-auto text-xs font-medium ${masalah ? "text-amber-700" : "text-emerald-700"}`}>
                                {masalah ? `${masalah} hal perlu dicek` : "Siap berjalan"}
                                {e.berlangsung && ` · ${e.hadir} sudah hadir`}
                              </span>
                              <Link href={`/admin/events/${e.id}/peserta`} className={btnClass("secondary", "sm")}><Users className="h-3.5 w-3.5" /> Peserta</Link>
                              <a href={`/admin/events/${e.id}/absensi`} target="_blank" className={btnClass("secondary", "sm")}><Printer className="h-3.5 w-3.5" /> QR absensi</a>
                              <Link href={`/admin/events/${e.id}/edit`} className={btnClass("secondary", "sm")}>Ubah</Link>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
              <button type="button" onClick={cek} disabled={pending} className="text-xs font-semibold text-brand-600 hover:underline disabled:opacity-50">Periksa ulang</button>
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-md bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800">Tutup</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
