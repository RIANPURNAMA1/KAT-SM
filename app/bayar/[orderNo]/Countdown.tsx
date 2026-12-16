"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";

const pad = (n: number) => String(n).padStart(2, "0");

/** Hitung mundur batas waktu pembayaran & unggah bukti. `deadline` = epoch ms. */
export function Countdown({ deadline }: { deadline: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, deadline - (now ?? deadline - 1));
  const s = Math.floor(left / 1000);
  const parts: [string, string][] = [[pad(Math.floor(s / 3600)), "Jam"], [pad(Math.floor((s % 3600) / 60)), "Menit"], [pad(s % 60), "Detik"]];
  const urgent = s < 3600;
  return (
    <div className={`rounded-lg border p-4 ${urgent ? "border-rose-200 bg-rose-50" : "border-amber-200 bg-amber-50"}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Timer className={`mt-0.5 h-5 w-5 shrink-0 ${urgent ? "text-rose-600" : "text-amber-600"}`} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">Selesaikan pembayaran dalam</p>
            <p className="text-xs text-slate-600">Batas: {new Date(deadline).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} WIB. Unggah bukti sebelum waktu habis.</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 max-sm:w-full" suppressHydrationWarning>
          {parts.map(([v, l], i) => (
            <div key={l} className="flex items-center gap-1.5 max-sm:flex-1">
              <div className="grid min-w-[52px] place-items-center rounded-md bg-white px-2 py-1.5 shadow-sm ring-1 ring-slate-200 max-sm:flex-1">
                <span className="text-xl font-bold tabular-nums leading-none text-slate-900">{v}</span>
                <span className="mt-0.5 text-[10px] text-slate-500">{l}</span>
              </div>
              {i < 2 && <span className="font-bold text-slate-400">:</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
