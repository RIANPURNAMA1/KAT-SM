"use client";

import { useState } from "react";
import { Headset, MessageCircle, X } from "lucide-react";

/** Tombol "Butuh bantuan?" melayang di pojok kanan bawah → chat WhatsApp CS dengan nomor invoice terisi. */
export function HelpButton({ wa, company, topic, code: refText }: { wa: string; company: string; topic: string; code?: string }) {
  const [open, setOpen] = useState(false);
  const text = encodeURIComponent(`Halo ${company}, saya butuh bantuan terkait ${topic}.`);
  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && (
        <div className="w-[min(320px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-start justify-between gap-3 bg-primary px-4 py-3.5 text-white">
            <div>
              <p className="font-semibold">Butuh bantuan?</p>
              <p className="text-xs text-white/80">Tim CS {company} siap membantu Anda.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="rounded-full p-1 hover:bg-white/15"><X className="h-4 w-4" /></button>
          </div>
          <div className="space-y-3 p-4 text-sm text-slate-600">
            <p>Ada kendala saat mendaftar atau membayar? Hubungi kami{refText ? <>, sebutkan <b className="font-mono text-slate-800">{refText}</b></> : null}.</p>
            {wa ? (
              <a href={`https://wa.me/${wa}?text=${text}`} target="_blank" rel="noreferrer" className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-semibold text-white transition hover:bg-emerald-600">
                <MessageCircle className="h-4 w-4" /> Chat CS via WhatsApp
              </a>
            ) : (
              <p className="rounded-md bg-amber-50 px-3 py-2.5 text-xs text-amber-700">Nomor WhatsApp CS belum diatur. Admin dapat mengisinya di Pengaturan → WhatsApp Customer Service.</p>
            )}
          </div>
        </div>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110">
        <Headset className="h-5 w-5" /> Butuh bantuan?
      </button>
    </div>
  );
}
