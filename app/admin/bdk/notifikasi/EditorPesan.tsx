"use client";

import { useRef } from "react";
import {
  INFO_TEMPLATE,
  MAKS_TEMPLATE_PESERTA,
  VARIABEL_TEMPLATE,
  isiTemplate,
  templateBawaanUntuk,
  type JenisTemplate,
  type NilaiTemplate,
} from "@/lib/bdk-ui/wa-template";

const textareaCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-[13px] leading-5 text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20";

// Data contoh untuk pratinjau.
const CONTOH: Record<JenisTemplate, NilaiTemplate> = {
  pendaftaran: {
    nama: "Budi Santoso",
    harga: "Rp99.000",
    nominal: "Rp99.037",
    kode: "37",
    batas: "05 Des 2026, 09.38 WIB",
    link: "https://bisnisdikorea.com/pembayaran",
  },
  lunas: { nama: "Budi Santoso", link: "https://bisnisdikorea.com/login" },
  habis: { nama: "Budi Santoso", nominal: "Rp99.037" },
};

/** Editor satu template pesan WhatsApp: variabel yang bisa diklik + pratinjau langsung. */
export default function EditorPesan({
  jenis,
  nilai,
  onChange,
}: {
  jenis: JenisTemplate;
  nilai: string;
  onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const info = INFO_TEMPLATE[jenis];
  const variabel = VARIABEL_TEMPLATE[jenis];

  function sisipkan(kode: string) {
    const el = ref.current;
    const mulai = el?.selectionStart ?? nilai.length;
    const akhir = el?.selectionEnd ?? nilai.length;
    onChange(nilai.slice(0, mulai) + kode + nilai.slice(akhir));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(mulai + kode.length, mulai + kode.length);
    });
  }

  return (
    <div className="rounded-md border border-slate-200 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <label htmlFor={`pesan-${jenis}`} className="block text-sm font-bold text-slate-900">
            Pesan: {info.judul}
          </label>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {info.kapan} Klik variabel untuk menyisipkannya.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(templateBawaanUntuk(jenis))}
          className="shrink-0 text-[11px] font-semibold text-brand-600 hover:underline"
        >
          Kembalikan ke bawaan
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {variabel.map((v) => (
          <button
            key={v.kode}
            type="button"
            title={v.arti}
            onClick={() => sisipkan(v.kode)}
            className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 transition-colors hover:bg-brand-50 hover:text-brand-600"
          >
            {v.kode}
          </button>
        ))}
      </div>

      <div className="mt-2.5 grid gap-3 lg:grid-cols-2">
        <div>
          <textarea
            id={`pesan-${jenis}`}
            ref={ref}
            rows={jenis === "pendaftaran" ? 13 : 9}
            maxLength={MAKS_TEMPLATE_PESERTA}
            value={nilai}
            onChange={(e) => onChange(e.target.value)}
            className={textareaCls}
          />
          <p className="mt-1 text-[11px] leading-5 text-slate-500">
            {nilai.length}/{MAKS_TEMPLATE_PESERTA} · Baris yang memuat variabel tanpa nilai otomatis dibuang.
            Gunakan *teks* untuk huruf tebal di WhatsApp.
          </p>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Pratinjau (contoh data)
          </p>
          <div className="max-h-[22rem] overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-[#E7F5DC] p-3 text-[13px] leading-5 text-slate-800">
            {isiTemplate(nilai, CONTOH[jenis])}
          </div>
        </div>
      </div>
    </div>
  );
}
