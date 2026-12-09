"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { AddSlotButton, SlotActions, TambahPeserta } from "./SlotTools";

export const POSISI_OPSI = [
  { kode: "A", label: "Modal di atas 2M & Punya Ide Bisnis di Korea" },
  { kode: "B", label: "Modal 100jt - 1M & Minat Indonesia-Korea Business Project" },
  { kode: "C", label: "Modal 50 sd. 100jt, Minat I-K Business Project Fulltime" },
  { kode: "D", label: "Modal 50 sd. 100jt, Minat I-K Business Project dan Kerja Part-time di Korea (wajib punya ijazah S1 untuk ini)" },
] as const;
const posisi = (k?: string | null) => { const o = POSISI_OPSI.find((x) => x.kode === k?.toUpperCase()); return o ? `${o.kode}. ${o.label}` : ""; };

/** "2026-11-24" → "Selasa, 24 Nov 2026" (tanggal murni, tanpa pergeseran zona waktu). */
const tgl = (t: string) => new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "short", year: "numeric" });

export interface SlotRow { id: number; kategori: string; tanggal: string; jam: string; kuota: number; aktif: boolean; terisi: number; sisa: number }
export interface PesertaRow { id: number; tanggal: string; jam: string; status: string; catatan: string | null; nama: string; whatsapp: string; email: string; kategori: string }
export interface WaitingRow { id: number; nama: string; whatsapp: string; email: string; posisi: string | null; status: string; catatan: string | null }

const STATUS: Record<string, { label: string; tone: string }> = {
  dikonfirmasi: { label: "Dikonfirmasi", tone: "bg-emerald-50 text-emerald-700" },
  selesai: { label: "Selesai", tone: "bg-slate-100 text-slate-600" },
};

export function JadwalBoard({ slots, peserta, waiting, canWrite = false }: { slots: SlotRow[]; peserta: PesertaRow[]; waiting: WaitingRow[]; canWrite?: boolean }) {
  const [tab, setTab] = useState<"slot" | "waiting">("slot");
  const [kat, setKat] = useState("semua");
  const [open, setOpen] = useState<number | null>(null);
  const tampil = slots.filter((s) => kat === "semua" || s.kategori === kat);
  const tabs = [
    { key: "slot" as const, label: "Slot jadwal", icon: CalendarDays, n: slots.length },
    { key: "waiting" as const, label: "Waitinglist", icon: Users, n: waiting.length },
  ];

  return (
    <div className="space-y-4">
      <div role="tablist" className="flex gap-1 rounded-full bg-slate-100 p-1">
        {tabs.map((t) => {
          const on = tab === t.key;
          return (
            <button key={t.key} type="button" role="tab" aria-selected={on} onClick={() => setTab(t.key)}
              className={cn("flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition-colors", on ? "bg-white text-ink shadow-sm" : "text-ink-500 hover:text-ink")}>
              <t.icon className="h-4 w-4" /> {t.label}
              <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold", on ? "bg-primary text-white" : "bg-slate-200 text-slate-600")}>{t.n}</span>
            </button>
          );
        })}
      </div>

      {tab === "slot" && (
        <section className="overflow-hidden rounded-md border border-white/80 bg-white/85 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-bold text-ink">Slot tersedia <span className="font-medium text-ink-500">({tampil.length})</span></h2>
            {canWrite && <AddSlotButton />}
            <div className="flex flex-wrap gap-1">
              {["semua", ...POSISI_OPSI.map((o) => o.kode)].map((k) => (
                <button key={k} type="button" onClick={() => setKat(k)}
                  className={cn("rounded-full px-2.5 py-1 text-xs font-semibold transition-colors", kat === k ? "bg-primary text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>
                  {k === "semua" ? "Semua" : k}
                </button>
              ))}
            </div>
          </div>
          {tampil.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-ink-500">{slots.length === 0 ? "Belum ada slot jadwal." : "Tidak ada slot di kategori ini."}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {tampil.map((s) => {
                const daftar = peserta.filter((p) => p.tanggal === s.tanggal && p.jam === s.jam && p.kategori === s.kategori);
                const persen = s.kuota > 0 ? Math.min(100, Math.round((s.terisi / s.kuota) * 100)) : 0;
                const penuh = s.sisa <= 0;
                return (
                  <div key={s.id} className={cn("p-4", !s.aktif && "bg-slate-50/60")}>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                      <span title={posisi(s.kategori)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200/80 bg-white text-sm font-bold text-ink">{s.kategori}</span>
                      <div className="min-w-[10rem] flex-1">
                        <p className="text-sm font-semibold text-ink">{tgl(s.tanggal)} · {s.jam} WIB</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200"><div className={cn("h-full rounded-full", penuh ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${persen}%` }} /></div>
                          <span className="text-xs text-ink-500"><b className="text-ink">{s.terisi}</b>/{s.kuota} terisi{penuh && <span className="ml-1 font-semibold text-amber-700">· Penuh</span>}</span>
                        </div>
                      </div>
                      <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", s.aktif ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600")}>{s.aktif ? "Aktif" : "Nonaktif"}</span>
                      <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}
                        className="inline-flex h-9 items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 text-xs font-semibold text-ink-700 transition hover:border-slate-300">
                        <Users className="h-3.5 w-3.5" /> Peserta
                        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open === s.id && "rotate-180")} />
                      </button>
                      {canWrite && <SlotActions slot={{ id: s.id, kategori: s.kategori, tanggal: s.tanggal, jam: s.jam, kuota: s.kuota, aktif: s.aktif, terisi: s.terisi }} />}
                    </div>
                    {open === s.id && (
                      <div className="mt-3 rounded-md bg-slate-50 p-3">
                        {daftar.length === 0 ? <p className="text-sm text-ink-500">Belum ada peserta di slot ini.</p> : (
                          <ul className="divide-y divide-slate-200">
                            {daftar.map((p) => (
                              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-ink">{p.nama}</p>
                                  <p className="text-xs text-ink-500">{p.whatsapp} · {p.email}</p>
                                  {p.catatan && <p className="mt-0.5 text-xs text-ink-700">Catatan: {p.catatan}</p>}
                                </div>
                                <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", STATUS[p.status]?.tone)}>{STATUS[p.status]?.label ?? p.status}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {canWrite && <div className="mt-3"><TambahPeserta slotId={s.id} aktif={s.aktif} /></div>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === "waiting" && (
        <section className="overflow-hidden rounded-md border border-white/80 bg-white/85 shadow-card">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-bold text-ink">Waitinglist</h2>
            <p className="mt-0.5 text-xs text-ink-500">Peserta yang masuk di sini karena semua slot kategorinya penuh.</p>
          </div>
          {waiting.length === 0 ? <p className="px-4 py-10 text-center text-sm text-ink-500">Belum ada peserta di waitinglist.</p> : (
            <ul className="divide-y divide-slate-100">
              {waiting.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{w.nama}</p>
                    <p className="text-xs text-ink-500">{w.whatsapp} · {w.email}</p>
                    {w.catatan && <p className="mt-0.5 text-xs text-ink-700">Catatan: {w.catatan}</p>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {w.posisi && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">Kategori {w.posisi}</span>}
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">{w.status}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
