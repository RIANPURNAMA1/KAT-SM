"use client";

import { useEffect, useRef, useState } from "react";
import { ImageOff, RotateCcw, Trash2, X } from "lucide-react";

/**
 * Poster event: tampil di halaman tiket publik (/event/[slug]). Kosong = halaman tiket memakai banner.
 * Hapus mengirim removePoster=1; poster benar-benar dikosongkan saat form disimpan.
 */
export function PosterField({ currentUrl }: { currentUrl: string | null }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [removed, setRemoved] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setPreview(f ? URL.createObjectURL(f) : null);
    kabari(f ?? null);
  }

  /** Beri tahu Amunisi Promosi (form yang sama) agar gambar poster-nya ikut terisi. */
  const kabari = (file: File | null) => fileRef.current?.form?.dispatchEvent(new CustomEvent("poster-picked", { detail: file }));

  function clearPicked() {
    if (fileRef.current) fileRef.current.value = "";
    setPreview(null);
    kabari(null);
  }

  const shown = preview ?? (removed ? null : currentUrl);
  const btn = "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors";

  return (
    <div className="space-y-2">
      <input type="hidden" name="removePoster" value={removed && !preview ? "1" : ""} />
      <div className="flex flex-wrap items-center gap-4">
        {shown ? (
          // Pratinjau utuh (tidak dipotong): tinggi tetap, lebar mengikuti rasio poster.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="Pratinjau poster" className="h-24 w-auto max-w-[160px] rounded-lg object-contain ring-1 ring-slate-200" />
        ) : (
          <span className="grid h-24 w-[72px] place-items-center rounded-lg bg-slate-50 text-slate-300 ring-1 ring-slate-200">
            <ImageOff className="h-5 w-5" />
          </span>
        )}
        <input
          ref={fileRef}
          type="file"
          name="poster"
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
        {currentUrl && !preview && !removed && (
          <button type="button" onClick={() => setRemoved(true)} className={`${btn} text-rose-600 hover:bg-rose-50`}>
            <Trash2 className="h-3.5 w-3.5" /> Hapus poster
          </button>
        )}
        {currentUrl && removed && !preview && (
          <>
            <span className="text-xs text-rose-600">Poster dihapus saat event disimpan — halaman tiket memakai banner.</span>
            <button type="button" onClick={() => setRemoved(false)} className={`${btn} text-slate-600 hover:bg-slate-100`}>
              <RotateCcw className="h-3.5 w-3.5" /> Urungkan
            </button>
          </>
        )}
      </div>
      {!shown && <p className="text-xs text-slate-500">Belum ada poster — halaman pendaftaran/tiket menampilkan banner.</p>}
    </div>
  );
}
