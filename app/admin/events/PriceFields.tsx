"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field, Input } from "@/components/ui";

export type TicketDraft = { id?: number; name: string; normalPrice: number; strikePrice?: number | null; affiliatePrice: number; stock: number; locked?: number };

const rp = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n || 0);

/** Pilihan gratis / berbayar. Untuk event berbayar, admin menyusun jenis tiket langsung di sini. */
export function PriceFields({ isPaid, tickets, capacity, freeStrikePrice = null }: { isPaid: boolean; tickets: TicketDraft[]; capacity: number; freeStrikePrice?: number | null }) {
  const [paid, setPaid] = useState(isPaid);
  // Event gratis: harga coret opsional (dicentang bila dipakai).
  const [useStrike, setUseStrike] = useState(!!freeStrikePrice);
  const [strike, setStrike] = useState<number>(freeStrikePrice ?? 0);
  const [rows, setRows] = useState<TicketDraft[]>(tickets.length ? tickets : [{ name: "Reguler", normalPrice: 150000, affiliatePrice: 100000, stock: capacity || 100 }]);
  const set = (i: number, patch: Partial<TicketDraft>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const normalLow = rows.length ? Math.min(...rows.map((r) => r.normalPrice || 0)) : 0;
  const cell = "h-10 w-full rounded-full border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-brand-500";

  return (
    <>
      <Field label="Jenis event" required className="md:col-span-2">
        <div className="flex gap-2 md:max-w-sm">
          {[{ v: false, l: "Gratis" }, { v: true, l: "Berbayar" }].map((o) => (
            <label key={o.l} className={`flex flex-1 cursor-pointer items-center justify-center rounded-md border px-3 py-2 text-sm font-medium ${paid === o.v ? "border-primary bg-primary text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
              <input type="radio" name="isPaid" value={o.v ? "1" : "0"} checked={paid === o.v} onChange={() => setPaid(o.v)} className="sr-only" />
              {o.l}
            </label>
          ))}
        </div>
      </Field>

      {!paid && (
        <div className="md:col-span-2 rounded-md border border-slate-200/80 bg-slate-50/60 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
            <input type="checkbox" name="freeStrike" value="1" checked={useStrike} onChange={(e) => setUseStrike(e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-[#1789D1]" />
            Pakai harga coret
          </label>
          <p className="mt-0.5 pl-6 text-xs text-slate-500">Tampilkan harga asli yang dicoret di samping label Gratis, mis. <s>Rp150.000</s> <b className="text-emerald-600">Gratis</b>.</p>
          {useStrike && (
            <div className="mt-3 flex flex-wrap items-end gap-3 pl-6">
              <label className="text-xs font-semibold text-slate-600">Harga coret (Rp)
                <input type="number" name="freeStrikePrice" min={1000} step={1000} value={strike || ""} onChange={(e) => setStrike(Number(e.target.value))} required className={`${cell} mt-1 w-48`} />
              </label>
              <p className="pb-2 text-sm">Pratinjau: {strike > 0 && <s className="text-slate-400">{rp(strike)}</s>} <b className="text-emerald-600">Gratis</b></p>
            </div>
          )}
        </div>
      )}

      {paid && (
        <div className="md:col-span-2">
          <input type="hidden" name="tickets" value={JSON.stringify(rows)} />
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-900">Jenis tiket</p>
              <p className="text-xs text-slate-500">Harga event mengikuti tiket. Member membeli tiket dengan harga member lebih dulu, lalu menjualnya dengan harga normal.</p>
            </div>
            <button type="button" onClick={() => setRows((r) => [...r, { name: "", normalPrice: 0, affiliatePrice: 0, stock: 0 }])} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-slate-300"><Plus className="h-3.5 w-3.5" /> Tambah tiket</button>
          </div>

          <div className="mt-3 space-y-3">
            {rows.map((r, i) => (
              <div key={r.id ?? `n${i}`} className="rounded-md border border-slate-200/80 bg-slate-50/60 p-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="text-xs font-semibold text-slate-600">Nama tiket
                    <input value={r.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="Reguler / VIP" required className={`${cell} mt-1`} />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">Harga normal (Rp)
                    <input type="number" min={0} step={1000} value={r.normalPrice || ""} onChange={(e) => set(i, { normalPrice: Number(e.target.value) })} required className={`${cell} mt-1`} />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">Harga coret (Rp) <span className="font-normal text-slate-400">opsional</span>
                    <input type="number" min={0} step={1000} value={r.strikePrice || ""} onChange={(e) => set(i, { strikePrice: Number(e.target.value) || null })} placeholder="Kosong = tanpa coret" className={`${cell} mt-1`} />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">Harga affiliate (Rp)
                    <input type="number" min={0} step={1000} value={r.affiliatePrice || ""} onChange={(e) => set(i, { affiliatePrice: Number(e.target.value) })} required className={`${cell} mt-1`} />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">Stok tiket
                    <input type="number" min={r.locked ?? 0} value={r.stock || ""} onChange={(e) => set(i, { stock: Number(e.target.value) })} required className={`${cell} mt-1`} />
                  </label>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    {r.strikePrice && r.strikePrice > r.normalPrice ? <>Tampil: <s className="text-slate-400">{rp(r.strikePrice)}</s> <b className="text-slate-800">{rp(r.normalPrice)}</b> · </> : null}
                    {r.strikePrice && r.strikePrice <= r.normalPrice ? <b className="text-rose-600">Harga coret harus lebih besar dari harga normal · </b> : null}
                    Untung member per tiket: <b className="text-emerald-600">{rp(Math.max(0, r.normalPrice - r.affiliatePrice))}</b>{r.locked ? ` · ${r.locked} tiket sudah dialokasikan/terjual` : ""}</span>
                  {rows.length > 1 && <button type="button" onClick={() => setRows((x) => x.filter((_, k) => k !== i))} className="inline-flex items-center gap-1 text-red-600 hover:underline"><Trash2 className="h-3.5 w-3.5" /> Hapus</button>}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Harga event yang ditampilkan: mulai <b>{rp(normalLow)}</b> per tiket.</p>
        </div>
      )}
    </>
  );
}
