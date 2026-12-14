"use client";

import { useEffect, useRef, useState } from "react";
import { ImageOff, RotateCcw, Trash2, X } from "lucide-react";
import { DEFAULT_EVENT_BANNER, isDefaultEventBanner } from "@/lib/event-banner";

/**
 * Banner event: pratinjau, ganti file, dan hapus banner yang sudah ada.
 * Hapus mengirim removeBanner=1; banner benar-benar dihapus saat form disimpan.
 */
export function BannerField({ currentUrl }: { currentUrl: string | null }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [removed, setRemoved] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  function clearPicked() {
    if (fileRef.current) fileRef.current.value = "";
    setPreview(null);
  }

  // Belum ada banner (event baru) atau banner dihapus → pratinjau banner bawaan.
  const isDefault = !currentUrl || isDefaultEventBanner(currentUrl);
  const shown = preview ?? (removed || !currentUrl ? DEFAULT_EVENT_BANNER : currentUrl);
  const btn = "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors";

  return (
    <div className="space-y-2">
      <input type="hidden" name="removeBanner" value={removed && !preview ? "1" : ""} />
      <div className="flex flex-wrap items-center gap-4">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="Pratinjau banner" className="h-16 w-28 rounded-lg object-cover ring-1 ring-slate-200" />
        ) : (
          <span className="grid h-16 w-28 place-items-center rounded-lg bg-slate-50 text-slate-300 ring-1 ring-slate-200">
            <ImageOff className="h-5 w-5" />
          </span>
        )}
        <input
          ref={fileRef}
          type="file"
          name="banner"
          accept="image/jpeg,image/png,image/webp"
          onChange={pick}
          className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-600"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {preview && (
          <button type="button" onClick={clearPicked} className={`${btn} text-slate-600 hover:bg-slate-100`}>
            <X className="h-3.5 w-3.5" /> Batal pilih file
          </button>
        )}
        {!isDefault && !preview && !removed && (
          <button type="button" onClick={() => setRemoved(true)} className={`${btn} text-rose-600 hover:bg-rose-50`}>
            <Trash2 className="h-3.5 w-3.5" /> Hapus banner
          </button>
        )}
        {!isDefault && removed && !preview && (
          <>
            <span className="text-xs text-rose-600">Banner diganti banner bawaan saat event disimpan.</span>
            <button type="button" onClick={() => setRemoved(false)} className={`${btn} text-slate-600 hover:bg-slate-100`}>
              <RotateCcw className="h-3.5 w-3.5" /> Urungkan
            </button>
          </>
        )}
      </div>
      {isDefault && !preview && <p className="text-xs text-slate-500">Memakai banner bawaan. Unggah gambar untuk menggantinya.</p>}
    </div>
  );
}
