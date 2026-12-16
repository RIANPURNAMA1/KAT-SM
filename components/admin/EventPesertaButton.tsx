"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ExternalLink, MessageCircle, Search, Users, X } from "lucide-react";
import type { PesertaLengkap } from "@/lib/services/affiliate";

const STATUS: Record<string, [string, string]> = {
  REGISTERED: ["Terdaftar", "bg-amber-50 text-amber-700 ring-amber-200"],
  ATTENDED: ["Hadir", "bg-emerald-50 text-emerald-700 ring-emerald-200"],
  CANCELLED: ["Batal", "bg-slate-100 text-slate-500 ring-slate-200"],
};
const GENDER: Record<string, string> = { L: "Laki-laki", P: "Perempuan", male: "Laki-laki", female: "Perempuan" };
const waLink = (no: string) => `https://wa.me/${no.replace(/\D/g, "").replace(/^0/, "62")}`;
const waktu = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Tombol "Lihat peserta" + popup data lengkap peserta event yang dibawa satu member. */
export function EventPesertaButton({ eventId, eventName, memberName, peserta }: { eventId: number; eventName: string; memberName: string; peserta: PesertaLengkap[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return peserta;
    return peserta.filter((p) => [p.name, p.whatsapp, p.email ?? "", p.ticketCode ?? "", p.regency ?? ""].some((v) => v.toLowerCase().includes(t)));
  }, [peserta, q]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={peserta.length === 0}
        className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-brand-500 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Users className="h-3.5 w-3.5" /> Lihat peserta
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Peserta ${eventName}`}>
          <div className="sheet-backdrop absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="sheet-panel relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-3xl sm:rounded-2xl">
            {/* Header */}
            <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">Peserta dari {memberName}</p>
                <h3 className="mt-0.5 truncate text-base font-semibold text-slate-900">{eventName}</h3>
                <p className="mt-0.5 text-xs text-slate-500">{peserta.length} peserta</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>

            {peserta.length > 3 && (
              <div className="border-b border-slate-100 px-5 py-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, WhatsApp, email, kode tiket..." className="h-9 w-full rounded-md border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-brand-500" />
                </div>
              </div>
            )}

            {/* Daftar peserta */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 px-5 py-4">
              {list.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Tidak ada peserta yang cocok.</p>}
              {list.map((p) => {
                const [label, tone] = STATUS[p.status] ?? [p.status, "bg-slate-100 text-slate-600 ring-slate-200"];
                const baris: [string, React.ReactNode][] = [
                  ["Jenis kelamin", p.gender ? GENDER[p.gender] ?? p.gender : null],
                  ["Email", p.email],
                  ["Provinsi", p.province],
                  ["Kab/Kota", p.regency],
                  ["Kecamatan", p.district],
                  ["Alamat", p.address],
                  ["Motivasi", p.motivation],
                  ...p.extra.map((x) => [x.label, x.value] as [string, React.ReactNode]),
                  ["Terdaftar", waktu(p.createdAt)],
                ];
                return (
                  <article key={p.id} className="rounded-xl border border-slate-200 bg-white">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-slate-100 px-4 py-3">
                      <p className="min-w-0 flex-1 truncate font-semibold text-slate-900">{p.name}</p>
                      {p.ticketCode && <span className="font-mono text-[11px] text-slate-500">{p.ticketCode}</span>}
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${tone}`}>{label}</span>
                    </div>
                    <dl className="grid gap-x-6 gap-y-2 px-4 py-3 text-sm sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="text-[11px] text-slate-500">WhatsApp</dt>
                        <dd className="flex items-center gap-2 text-slate-800">
                          <span className="truncate">{p.whatsapp}</span>
                          <a href={waLink(p.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline"><MessageCircle className="h-3.5 w-3.5" /> Chat</a>
                        </dd>
                      </div>
                      {baris.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => (
                        <div key={k} className={`min-w-0 ${k === "Alamat" || k === "Motivasi" ? "sm:col-span-2" : ""}`}>
                          <dt className="text-[11px] text-slate-500">{k}</dt>
                          <dd className="whitespace-pre-line break-words text-slate-800">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </article>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
              <Link href={`/admin/events/${eventId}/peserta`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline">
                Buka semua peserta event <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-md bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800">Tutup</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
