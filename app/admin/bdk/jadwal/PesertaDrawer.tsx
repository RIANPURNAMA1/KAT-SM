"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Search,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { formatTanggal, STATUS_LABEL } from "@/lib/bdk-ui/jadwal-format";
import { formatPosisi } from "@/lib/bdk-ui/posisi";
import TambahPeserta from "./TambahPeserta";

export type DrawerSlot = {
  id: number;
  kategori: string;
  tanggal: string;
  jam: string;
  kuota: number;
  aktif: boolean;
  terisi: number;
  sisa: number;
  selesai?: boolean;
  metode?: string;
  lokasiNama?: string | null;
};

export type DrawerPeserta = {
  id: number;
  status: string;
  catatan: string | null;
  kehadiran: string;
  pendaftaran: { nama: string; whatsapp: string; email: string };
};

type Msg = { ok: boolean; text: string } | null;

/** Durasi & kurva animasi buka/tutup: cepat di awal, melambat halus di akhir. */
const DURASI = 260;
const EASING = "cubic-bezier(0.32, 0.72, 0, 1)";

/**
 * Modal di tengah layar berisi peserta satu slot BP: ringkasan kuota, pencarian,
 * tabel peserta (bisa dihapus dari jadwal), dan form tambah peserta.
 */
export default function PesertaDrawer<P extends DrawerPeserta>({
  slot,
  daftar,
  saving,
  msg,
  onTutupMsg,
  /** Esc tidak menutup panel selama dialog konfirmasi terbuka. */
  kunciEsc,
  onClose,
  onHapus,
  onTambahSelesai,
}: {
  slot: DrawerSlot;
  daftar: P[];
  saving: boolean;
  msg: Msg;
  onTutupMsg: () => void;
  kunciEsc: boolean;
  onClose: () => void;
  onHapus: (p: P) => void;
  onTambahSelesai: (m: { ok: boolean; text: string }) => void | Promise<void>;
}) {
  const [cari, setCari] = useState("");
  const [masuk, setMasuk] = useState(false);
  const timerTutup = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Tutup dengan animasi: modal mengecil & memudar dulu, baru dilepas dari halaman.
  const tutup = useCallback(() => {
    if (timerTutup.current) return;
    setMasuk(false);
    timerTutup.current = setTimeout(onClose, DURASI);
  }, [onClose]);

  // Animasi masuk (2 frame agar posisi awal sempat dirender) + kunci scroll halaman di belakang panel.
  useEffect(() => {
    let id2 = 0;
    const id = requestAnimationFrame(() => {
      id2 = requestAnimationFrame(() => setMasuk(true));
    });
    const sebelumnya = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(id);
      cancelAnimationFrame(id2);
      if (timerTutup.current) clearTimeout(timerTutup.current);
      document.body.style.overflow = sebelumnya;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !kunciEsc) tutup();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [kunciEsc, tutup]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return daftar;
    return daftar.filter((p) =>
      [p.pendaftaran.nama, p.pendaftaran.whatsapp, p.pendaftaran.email].some((v) => v.toLowerCase().includes(q)),
    );
  }, [daftar, cari]);

  const persen = slot.kuota > 0 ? Math.min(100, Math.round((slot.terisi / slot.kuota) * 100)) : 0;
  const penuh = slot.sisa <= 0;
  const offline = slot.metode === "offline";

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-peserta-title"
    >
      <div
        className={`absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity ${masuk ? "opacity-100" : "opacity-0"}`}
        style={{ transitionDuration: `${DURASI}ms` }}
        onClick={tutup}
        aria-hidden="true"
      />

      <aside
        className={`relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-md bg-slate-50 shadow-2xl ring-1 ring-slate-200 transition-[transform,opacity] will-change-transform ${
          masuk ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-95 opacity-0"
        }`}
        style={{ transitionDuration: `${DURASI}ms`, transitionTimingFunction: EASING }}
      >
        {/* Header */}
        <header className="border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start gap-3">
            <span
              title={formatPosisi(slot.kategori)}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-primary text-base font-bold text-white"
            >
              {slot.kategori}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Peserta Business Presentation</p>
              <h2 id="drawer-peserta-title" className="mt-0.5 text-base font-bold text-slate-900">
                {formatTanggal(slot.tanggal)} · {slot.jam} WIB
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  {formatPosisi(slot.kategori)}
                </span>
                {offline ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700 ring-1 ring-orange-200">
                    <MapPin className="h-3 w-3" /> Offline{slot.lokasiNama ? ` · ${slot.lokasiNama}` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#2D8CFF]/10 px-2 py-0.5 text-[11px] font-semibold text-[#1a6fd6] ring-1 ring-[#2D8CFF]/20">
                    <Video className="h-3 w-3" /> Online
                  </span>
                )}
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    slot.selesai ? "bg-slate-100 text-slate-500" : slot.aktif ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {slot.selesai ? "Selesai" : slot.aktif ? "Aktif" : "Nonaktif"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={tutup}
              aria-label="Tutup panel peserta"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Ringkasan kuota */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { label: "Terisi", nilai: slot.terisi, warna: "text-primary" },
              { label: "Kuota", nilai: slot.kuota, warna: "text-slate-900" },
              { label: "Sisa kursi", nilai: slot.sisa, warna: penuh ? "text-amber-600" : "text-emerald-600" },
            ].map((k) => (
              <div key={k.label} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] font-semibold text-slate-500">{k.label}</p>
                <p className={`text-xl font-bold leading-tight ${k.warna}`}>{k.nilai}</p>
              </div>
            ))}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className={`h-full rounded-full ${penuh ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${persen}%` }} />
          </div>
        </header>

        {/* Isi (scroll sendiri) */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {msg && (
            <div
              role={msg.ok ? "status" : "alert"}
              className={`flex items-start gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium ring-1 ${
                msg.ok ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"
              }`}
            >
              {msg.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              <span className="flex-1">{msg.text}</span>
              <button type="button" onClick={onTutupMsg} className="shrink-0 text-xs font-semibold opacity-60 hover:opacity-100">
                Tutup
              </button>
            </div>
          )}

          <section className="overflow-hidden rounded-md border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Users className="h-4 w-4 text-primary" /> Daftar peserta
                <span className="font-medium text-slate-500">({daftar.length})</span>
              </h3>
              {daftar.length > 0 && (
                <label className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={cari}
                    onChange={(e) => setCari(e.target.value)}
                    placeholder="Cari nama, WA, email…"
                    aria-label="Cari peserta"
                    className="h-8 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </label>
              )}
            </div>

            {daftar.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-slate-100">
                  <Users className="h-5 w-5 text-slate-400" />
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-700">Belum ada peserta di slot ini</p>
                {slot.aktif && <p className="mt-1 text-xs text-slate-500">Tambahkan peserta lewat form di bawah.</p>}
              </div>
            ) : tampil.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">Tidak ada peserta yang cocok dengan “{cari}”.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-primary text-left text-[11px] font-bold uppercase tracking-wide text-white">
                      <th className="w-10 border border-primary-700 px-3 py-2.5 text-center">No</th>
                      <th className="border border-primary-700 px-3 py-2.5">Peserta</th>
                      <th className="border border-primary-700 px-3 py-2.5">WhatsApp</th>
                      <th className="border border-primary-700 px-3 py-2.5">Catatan</th>
                      <th className="border border-primary-700 px-3 py-2.5 text-center">Status</th>
                      <th className="w-14 border border-primary-700 px-2 py-2.5 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tampil.map((p, i) => {
                      const st = STATUS_LABEL[p.status];
                      return (
                        <tr key={p.id} className="align-top odd:bg-white even:bg-slate-50 hover:bg-primary/5">
                          <td className="border border-slate-200 px-3 py-2.5 text-center text-xs font-semibold text-slate-500">{i + 1}</td>
                          <td className="border border-slate-200 px-3 py-2.5">
                            <p className="font-semibold text-slate-900">{p.pendaftaran.nama}</p>
                            <p className="mt-0.5 break-all text-xs text-slate-500">{p.pendaftaran.email}</p>
                          </td>
                          <td className="whitespace-nowrap border border-slate-200 px-3 py-2.5">
                            <a
                              href={`https://wa.me/${p.pendaftaran.whatsapp.replace(/\D/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-xs font-medium text-emerald-700 hover:underline"
                            >
                              {p.pendaftaran.whatsapp}
                            </a>
                          </td>
                          <td className="border border-slate-200 px-3 py-2.5 text-xs text-slate-600">
                            {p.catatan || <span className="text-slate-300">—</span>}
                          </td>
                          <td className="border border-slate-200 px-3 py-2.5 text-center">
                            <span
                              className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                st?.tone ?? "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {st?.label ?? p.status}
                            </span>
                          </td>
                          <td className="border border-slate-200 px-2 py-2 text-center">
                            {p.kehadiran ? (
                              <span className="text-[11px] text-slate-400" title="Sudah diabsen, ubah lewat Absensi BP">
                                —
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onHapus(p)}
                                disabled={saving}
                                aria-label={`Hapus ${p.pendaftaran.nama} dari jadwal`}
                                title="Hapus dari jadwal"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {slot.aktif && !slot.selesai && (
            <section className="rounded-md border border-slate-200 bg-white p-4">
              <TambahPeserta slotId={slot.id} sisa={slot.sisa} onSelesai={onTambahSelesai} />
            </section>
          )}
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3">
          <Link
            href={`/admin/bdk/pendaftar?tab=jadwal&slot=${slot.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Buka di Data Pendaftar
          </Link>
          <button
            type="button"
            onClick={tutup}
            className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Tutup
          </button>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
