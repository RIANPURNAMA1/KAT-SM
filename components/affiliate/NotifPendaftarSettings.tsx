"use client";

import { useState, useTransition } from "react";
import { CalendarCheck, CheckCircle2, Loader2, MessageCircle, Receipt, Ticket, UserPlus, XCircle, type LucideIcon } from "lucide-react";
import { simpanNotifPendaftar } from "@/app/member/profile-actions";
import { cn } from "@/lib/utils";

type Jenis = "memberLead" | "memberEvent" | "memberTiketOrder" | "memberTiketLunas";

const JENIS: { key: Jenis; icon: LucideIcon; judul: string; ket: string }[] = [
  { key: "memberLead", icon: UserPlus, judul: "Pendaftar program", ket: "Ada yang mendaftar program (mis. Bisnis di Korea) lewat link Anda." },
  { key: "memberEvent", icon: CalendarCheck, judul: "Pendaftar event gratis", ket: "Ada yang mendaftar event gratis lewat link Anda." },
  { key: "memberTiketOrder", icon: Receipt, judul: "Pesanan tiket baru", ket: "Ada yang memesan tiket event berbayar, status masih menunggu pembayaran." },
  { key: "memberTiketLunas", icon: Ticket, judul: "Tiket lunas", ket: "Pesanan tiket dari link Anda sudah dibayar." },
];

function Saklar({ on, onClick, disabled, label }: { on: boolean; onClick: () => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-100 disabled:cursor-not-allowed disabled:opacity-50",
        on ? "bg-primary" : "bg-slate-300",
      )}
    >
      <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

/** Pengaturan notifikasi WhatsApp pendaftar: saklar utama + per jenis. Tersimpan otomatis tiap diklik. */
export function NotifPendaftarSettings({ aktifAwal, nonaktifAwal, whatsapp }: { aktifAwal: boolean; nonaktifAwal: string[]; whatsapp: string }) {
  const [aktif, setAktif] = useState(aktifAwal);
  const [nonaktif, setNonaktif] = useState<string[]>(nonaktifAwal);
  const [hasil, setHasil] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function simpan(nextAktif: boolean, nextNonaktif: string[]) {
    const sebelum = { aktif, nonaktif };
    setAktif(nextAktif);
    setNonaktif(nextNonaktif);
    setHasil(null);
    start(async () => {
      const r = await simpanNotifPendaftar({ aktif: nextAktif, nonaktif: nextNonaktif });
      const ok = !!r?.ok;
      if (!ok) { setAktif(sebelum.aktif); setNonaktif(sebelum.nonaktif); } // kembalikan bila gagal
      setHasil({ ok, text: (ok ? r?.message : r?.error) ?? (ok ? "Tersimpan." : "Gagal menyimpan.") });
    });
  }

  const ubahJenis = (k: Jenis) => simpan(aktif, nonaktif.includes(k) ? nonaktif.filter((x) => x !== k) : [...nonaktif, k]);

  return (
    <div>
      {/* Saklar utama */}
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600">
          <MessageCircle className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Notifikasi WhatsApp pendaftar</p>
          <p className="mt-0.5 text-xs leading-5 text-ink-500">
            Dikirim ke <span className="font-medium text-ink">+{whatsapp}</span> setiap ada pendaftar dari link promosi Anda,
            lengkap dengan nama dan nomor WhatsApp-nya agar bisa langsung di-follow up.
          </p>
        </div>
        <Saklar on={aktif} onClick={() => simpan(!aktif, nonaktif)} disabled={pending} label="Notifikasi WhatsApp pendaftar" />
      </div>

      {/* Per jenis */}
      <div className={cn("border-t border-slate-100", !aktif && "opacity-50")}>
        <p className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-ink-500 sm:px-5">Kirim notifikasi untuk</p>
        <ul className="divide-y divide-slate-100">
          {JENIS.map((j) => {
            const on = !nonaktif.includes(j.key);
            return (
              <li key={j.key} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <j.icon className="h-4 w-4 shrink-0 text-ink-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{j.judul}</p>
                  <p className="text-xs text-ink-500">{j.ket}</p>
                </div>
                <Saklar on={aktif && on} onClick={() => ubahJenis(j.key)} disabled={pending || !aktif} label={j.judul} />
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex min-h-[2.75rem] items-center gap-1.5 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs sm:px-5">
        {pending ? (
          <span className="flex items-center gap-1.5 text-ink-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Menyimpan...</span>
        ) : hasil ? (
          <span className={cn("flex items-center gap-1.5", hasil.ok ? "text-emerald-700" : "text-rose-600")}>
            {hasil.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />} {hasil.text}
          </span>
        ) : (
          <span className="text-ink-500">Perubahan tersimpan otomatis.</span>
        )}
      </div>
    </div>
  );
}
