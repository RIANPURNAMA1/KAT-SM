import { FileText } from "lucide-react";
import type { BuktiBayar } from "@/lib/services/event-pendaftar";

/** Gambar kecil bukti transfer (klik = buka ukuran penuh) + nama pengirim. */
export function BuktiBayarCell({ bukti, nama }: { bukti: BuktiBayar | undefined; nama: string }) {
  if (!bukti) return <>-</>;
  return (
    <div className="flex items-center gap-2.5">
      {bukti.url && (
        <a href={bukti.url} target="_blank" rel="noreferrer" title="Buka bukti bayar" aria-label={`Buka bukti bayar ${nama}`} className="block h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 hover:border-brand-400">
          {bukti.url.toLowerCase().endsWith(".pdf")
            ? <span className="grid h-full place-items-center text-rose-500"><FileText className="h-5 w-5" /></span>
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={bukti.url} alt="" loading="lazy" className="h-full w-full object-cover" />}
        </a>
      )}
      {bukti.ket && <span className="min-w-[90px] max-w-[180px] text-xs text-slate-500">{bukti.ket}</span>}
    </div>
  );
}
