import { QrCode } from "lucide-react";

/** Link absensi tidak dikenal, biasanya QR lama setelah panitia menekan "Ganti QR". */
export default function AbsenTidakBerlaku() {
  return (
    <div className="grid min-h-dvh place-items-center bg-slate-50 px-4 py-10">
      <main className="w-full max-w-md">
        <div className="rounded-3xl bg-white p-7 text-center shadow-[0_20px_50px_-24px_rgba(15,23,42,.35)] ring-1 ring-slate-900/5">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-600">
            <QrCode className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-lg font-bold text-ink">Link absensi tidak berlaku</h1>
          <p className="mt-2 text-sm text-ink-500">QR ini mungkin sudah diganti. Scan ulang QR terbaru yang dipasang panitia di lokasi acara.</p>
          <p className="mt-4 text-xs text-ink-500">Butuh bantuan? Hubungi panitia di meja registrasi.</p>
        </div>
        <p className="mt-8 text-center text-[11px] text-slate-400">DSS SM · Digital Support System Sukses Mendunia</p>
      </main>
    </div>
  );
}
