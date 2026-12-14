"use client";

import { Pencil, Plus } from "lucide-react";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { createProduct, updateProduct } from "@/app/admin/products/actions";

export type ProductFormData = {
  id: number; code: string; name: string; description: string | null; price: number;
  commissionPercent: number; commissionBase: "GROSS" | "NET"; externalUrl: string | null; imageUrl?: string | null; comingSoon?: boolean;
};

function Fields({ p }: { p?: ProductFormData }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Kode program" required hint="Dipakai pada referral link, mis. BDK"><Input name="code" defaultValue={p?.code} required className="uppercase" /></Field>
      <Field label="Nama program" required><Input name="name" defaultValue={p?.name} required /></Field>
      <Field label="Harga (Rp)" required><Input name="price" type="number" min={0} step={1000} defaultValue={p?.price ?? 0} required /></Field>
      <Field label="Persentase komisi (%)" required><Input name="commissionPercent" type="number" min={0} max={100} step="0.01" defaultValue={p?.commissionPercent ?? 0} required /></Field>
      <Field label="Dasar perhitungan komisi" required className="sm:col-span-2">
        <Select name="commissionBase" defaultValue={p?.commissionBase ?? "GROSS"}>
          <option value="GROSS">Harga bruto (sebelum diskon)</option>
          <option value="NET">Harga setelah diskon</option>
        </Select>
      </Field>
      <Field label="URL pendaftaran eksternal" className="sm:col-span-2" hint="Tujuan referral link bila tidak ada landing page terbit, mis. https://bisnisdikorea.com/ (ref ikut tersimpan sampai peserta mengisi /daftar)">
        <Input name="externalUrl" type="url" defaultValue={p?.externalUrl ?? ""} placeholder="https://" />
      </Field>
      <Field label="Thumbnail program" hint="JPG/PNG/WEBP, maks 4MB. Rasio 16:9 disarankan. Tampil di menu Program member." className="sm:col-span-2">
        <div className="flex items-center gap-4">
          {p?.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.imageUrl} alt="Thumbnail" className="h-16 w-28 rounded-lg object-cover ring-1 ring-slate-200" />
          )}
          <input type="file" name="image" accept="image/*" className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-600" />
        </div>
      </Field>
      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
        <input type="checkbox" name="comingSoon" defaultChecked={p?.comingSoon ?? false} className="mt-0.5 h-4 w-4 rounded border-slate-300" />
        <span className="text-sm"><span className="font-semibold text-slate-800">Belum terintegrasi (Coming soon)</span><span className="block text-xs text-slate-500">Bila dicentang, saat member mengklik program ini di menu Program, tampil popup &ldquo;Coming soon&rdquo; dan halaman detail tidak dibuka.</span></span>
      </label>
      <Field label="Deskripsi" className="sm:col-span-2"><Textarea name="description" defaultValue={p?.description ?? ""} /></Field>
      {p && <p className="text-[11px] text-slate-400 sm:col-span-2">Perubahan harga/komisi hanya berlaku untuk transaksi baru. Komisi transaksi lama tersimpan sebagai snapshot.</p>}
    </div>
  );
}

export function CreateProductButton() {
  return (
    <Modal title="Tambah program" wide trigger={(open) => <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Program</Button>}>
      {(close) => (
        <ActionForm action={createProduct} onSuccess={close} className="space-y-4">
          <Fields />
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function EditProductButton({ p }: { p: ProductFormData }) {
  return (
    <Modal title={`Ubah program ${p.code}`} wide trigger={(open) => <Button variant="secondary" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>}>
      {(close) => (
        <ActionForm action={updateProduct} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={p.id} />
          <Fields p={p} />
          <div className="flex justify-end"><SubmitButton>Simpan perubahan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}
