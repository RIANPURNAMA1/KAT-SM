"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui";
import { parseBanks, serializeBanks, type BankAccount } from "@/lib/bank";

/** Editor rekening pembayaran: tambah/hapus baris; disimpan ke setting `bank_accounts`. */
export function BankAccountsField({ initial }: { initial: string }) {
  const [rows, setRows] = useState<BankAccount[]>(() => { const r = parseBanks(initial); return r.length ? r : [{ bank: "", number: "", holder: "" }]; });
  const set = (i: number, k: keyof BankAccount, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="space-y-2">
      <input type="hidden" name="bank_accounts" value={serializeBanks(rows)} />
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-md border border-slate-200 bg-slate-50/50 p-2.5 sm:grid-cols-[110px_1fr_1fr_auto]">
          <Input placeholder="Bank (BCA)" value={r.bank} onChange={(e) => set(i, "bank", e.target.value)} />
          <Input placeholder="No. rekening" inputMode="numeric" value={r.number} onChange={(e) => set(i, "number", e.target.value)} className="col-span-2 sm:col-span-1 sm:order-none" />
          <Input placeholder="Atas nama" value={r.holder} onChange={(e) => set(i, "holder", e.target.value)} className="col-span-2 sm:col-span-1" />
          <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} title="Hapus rekening" className="row-start-1 col-start-2 grid h-10 w-10 place-items-center rounded-full text-rose-500 hover:bg-rose-50 sm:row-start-auto sm:col-start-auto"><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => setRows((x) => [...x, { bank: "", number: "", holder: "" }])} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 px-4 py-2 text-xs font-semibold text-ink-700 hover:border-primary hover:text-primary"><Plus className="h-3.5 w-3.5" /> Tambah rekening</button>
    </div>
  );
}
