"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Lock, Plus, RotateCcw, Trash2 } from "lucide-react";
import { BUILTIN_META, CUSTOM_TYPE_LABEL, DEFAULT_FIELDS, type BuiltinKey, type CustomType, type FormField } from "@/lib/event-form";
import { cn } from "@/lib/utils";

const inp = "h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm outline-none focus:border-primary";

/** Pembangun form pendaftaran peserta: atur urutan, wajib/opsional, ubah label, hapus, dan tambah bidang custom. */
export function FormBuilder({ initial }: { initial: FormField[] }) {
  const [fields, setFields] = useState<FormField[]>(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [newType, setNewType] = useState<CustomType>("text");
  const json = useMemo(() => JSON.stringify(fields), [fields]);

  const patch = (id: string, p: Partial<FormField>) => setFields((fs) => fs.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const move = (i: number, d: -1 | 1) => setFields((fs) => { const j = i + d; if (j < 0 || j >= fs.length) return fs; const n = [...fs]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const remove = (id: string) => setFields((fs) => fs.filter((f) => f.id !== id));
  const addCustom = () => {
    const id = `c${Date.now() % 1_000_000}`;
    const needsOpts = newType === "select" || newType === "radio" || newType === "checkbox";
    setFields((fs) => [...fs, { id, key: "custom", type: newType, label: "", required: false, options: needsOpts ? ["Pilihan 1", "Pilihan 2"] : undefined }]);
    setOpen(id);
  };
  const missing = (Object.keys(BUILTIN_META) as BuiltinKey[]).filter((k) => !fields.some((f) => f.key === k));
  const addBuiltin = (k: BuiltinKey) => setFields((fs) => [...fs, { ...DEFAULT_FIELDS.find((f) => f.key === k)! }]);

  return (
    <div className="rounded-lg border border-slate-200 p-4 md:col-span-2">
      <input type="hidden" name="formConfig" value={json} />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Form pendaftaran peserta</h3>
          <p className="text-xs text-slate-500">Atur isian yang diisi peserta saat membeli tiket. Nama dan WhatsApp selalu ada dan wajib.</p>
        </div>
        <button type="button" onClick={() => setFields(DEFAULT_FIELDS.map((f) => ({ ...f })))} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"><RotateCcw className="h-3.5 w-3.5" /> Kembalikan ke bawaan</button>
      </div>

      <ul className="mt-3 space-y-2">
        {fields.map((f, i) => {
          const meta = f.key === "custom" ? null : BUILTIN_META[f.key];
          const locked = Boolean(meta?.locked);
          const isOpen = open === f.id;
          const hasOpts = f.type === "select" || f.type === "radio" || f.type === "checkbox";
          return (
            <li key={f.id} className="rounded-md border border-slate-200 bg-slate-50/60">
              <div className="flex items-center gap-2 px-2.5 py-2">
                <div className="flex flex-col">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Naik" className="text-slate-400 hover:text-slate-700 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === fields.length - 1} aria-label="Turun" className="text-slate-400 hover:text-slate-700 disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                </div>
                <button type="button" onClick={() => setOpen(isOpen ? null : f.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{f.label || <span className="text-rose-500">(beri judul)</span>}</span>
                  <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-500 ring-1 ring-slate-200">{f.key === "custom" ? CUSTOM_TYPE_LABEL[f.type as CustomType] : "Bawaan"}</span>
                  <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform", isOpen && "rotate-180")} />
                </button>
                <label className={cn("flex shrink-0 items-center gap-1.5 text-xs", locked ? "text-slate-400" : "text-slate-600")} title={locked ? "Selalu wajib" : undefined}>
                  <input type="checkbox" checked={f.required} disabled={locked} onChange={(e) => patch(f.id, { required: e.target.checked })} /> Wajib
                  {locked && <Lock className="h-3 w-3" />}
                </label>
                {locked ? <span className="w-7" /> : <button type="button" onClick={() => remove(f.id)} aria-label="Hapus bidang" className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>}
              </div>
              {isOpen && (
                <div className="grid gap-3 border-t border-slate-200 p-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-600">Judul isian<input value={f.label} onChange={(e) => patch(f.id, { label: e.target.value })} maxLength={120} className={cn(inp, "mt-1 font-normal")} /></label>
                  {f.key !== "gender" && f.key !== "location" && <label className="text-xs font-semibold text-slate-600">Placeholder<input value={f.placeholder ?? ""} onChange={(e) => patch(f.id, { placeholder: e.target.value })} maxLength={120} className={cn(inp, "mt-1 font-normal")} /></label>}
                  <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Petunjuk di bawah isian (opsional)<input value={f.hint ?? ""} onChange={(e) => patch(f.id, { hint: e.target.value })} maxLength={200} className={cn(inp, "mt-1 font-normal")} /></label>
                  {hasOpts && (
                    <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Daftar pilihan (satu per baris, minimal 2)
                      <textarea value={(f.options ?? []).join("\n")} onChange={(e) => patch(f.id, { options: e.target.value.split("\n") })} rows={4} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal outline-none focus:border-primary" />
                    </label>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select value={newType} onChange={(e) => setNewType(e.target.value as CustomType)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
          {(Object.keys(CUSTOM_TYPE_LABEL) as CustomType[]).map((t) => <option key={t} value={t}>{CUSTOM_TYPE_LABEL[t]}</option>)}
        </select>
        <button type="button" onClick={addCustom} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-white hover:brightness-110"><Plus className="h-4 w-4" /> Tambah isian</button>
        {missing.map((k) => <button key={k} type="button" onClick={() => addBuiltin(k)} className="inline-flex h-9 items-center gap-1 rounded-md border border-dashed border-slate-300 px-2.5 text-xs text-slate-600 hover:border-primary hover:text-primary"><Plus className="h-3.5 w-3.5" /> {BUILTIN_META[k].title}</button>)}
      </div>
    </div>
  );
}
