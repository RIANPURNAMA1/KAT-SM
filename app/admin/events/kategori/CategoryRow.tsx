"use client";

import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { Input } from "@/components/ui";
import { deleteCategory, updateCategory } from "./actions";

export function CategoryRow({ c, used }: { c: { id: number; key: string; label: string; sortOrder: number; isActive: boolean }; used: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-3">
      <ActionForm action={updateCategory} className="flex flex-1 flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={c.id} />
        <Input name="sortOrder" type="number" defaultValue={c.sortOrder} className="w-16" aria-label="Urutan" />
        <Input name="label" defaultValue={c.label} required minLength={2} className="min-w-[160px] flex-1" aria-label="Nama kategori" />
        <label className="flex items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" name="isActive" value="1" defaultChecked={c.isActive} /> Aktif</label>
        <span className="text-xs text-slate-400">{used} event</span>
        <SubmitButton size="sm" variant="secondary">Simpan</SubmitButton>
      </ActionForm>
      <ActionButton action={deleteCategory} fields={{ id: c.id }} label="Hapus" variant="danger" confirm={`Hapus kategori "${c.label}"?`} />
    </div>
  );
}
