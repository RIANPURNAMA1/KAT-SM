"use client";

import { Pencil, Plus } from "lucide-react";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { createPromo, updatePromo } from "./actions";

export type P = { id: number; kind: string; title: string; url: string; caption: string | null; description: string | null; isActive: boolean; productId?: number | null; eventId?: number | null };
export type Targets = { products: { id: number; name: string }[]; events: { id: number; name: string }[] };

const fileCls = "text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-600";

function Fields({ p, targets }: { p?: P; targets: Targets }) {
  const kind = p?.kind ?? "POSTER";
  return (
    <div className="space-y-3">
      {p ? <input type="hidden" name="kind" value={p.kind} /> : (
        <Field label="Jenis" required>
          <Select name="kind" defaultValue="POSTER" onChange={(e) => {
            const f = e.currentTarget.form; if (!f) return;
            f.querySelectorAll<HTMLElement>("[data-kind]").forEach((el) => { el.hidden = el.dataset.kind !== e.currentTarget.value; });
          }}>
            <option value="POSTER">Poster promosi</option>
            <option value="VIDEO">Video promosi</option>
          </Select>
        </Field>
      )}
      <Field label="Untuk" hint="Materi ini dipakai untuk program atau event yang mana. Di sisi affiliate, materi dikelompokkan per program/event.">
        <Select name="target" defaultValue={p?.productId ? `P:${p.productId}` : p?.eventId ? `E:${p.eventId}` : ""}>
          <option value="">Umum (semua program &amp; event)</option>
          {targets.products.length > 0 && <optgroup label="Program">{targets.products.map((x) => <option key={x.id} value={`P:${x.id}`}>{x.name}</option>)}</optgroup>}
          {targets.events.length > 0 && <optgroup label="Event">{targets.events.map((x) => <option key={x.id} value={`E:${x.id}`}>{x.name}</option>)}</optgroup>}
        </Select>
      </Field>
      <Field label="Judul" required><Input name="title" defaultValue={p?.title} required maxLength={150} /></Field>
      <div data-kind="VIDEO" hidden={kind !== "VIDEO"}>
        <Field label="Link video" hint="YouTube, Google Drive, atau link video lain (http/https).">
          <Input name="url" defaultValue={p?.kind === "VIDEO" ? p.url : ""} placeholder="https://www.youtube.com/watch?v=..." />
        </Field>
      </div>
      <div data-kind="POSTER" hidden={kind !== "POSTER"}>
        <Field label={p ? "Ganti gambar poster (opsional)" : "Gambar poster"} hint="JPG / PNG / WEBP, maks. 4 MB.">
          <input type="file" name="image" accept="image/jpeg,image/png,image/webp" className={fileCls} />
        </Field>
        {p?.kind === "POSTER" && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.url} alt="" className="mt-2 h-28 rounded-md border border-slate-200 object-cover" />}
      </div>
      <Field label="Caption (siap salin)" hint="Teks yang bisa langsung disalin affiliate untuk posting."><Textarea name="caption" defaultValue={p?.caption ?? ""} maxLength={5000} className="min-h-[110px]" /></Field>
      <Field label="Keterangan / panduan"><Textarea name="description" defaultValue={p?.description ?? ""} maxLength={1000} className="min-h-[70px]" /></Field>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" name="isActive" defaultChecked={p ? p.isActive : true} className="h-4 w-4 rounded border-slate-300" />
        Tampilkan ke affiliate
      </label>
    </div>
  );
}

export function CreatePromoButton({ targets }: { targets: Targets }) {
  return (
    <Modal title="Tambah materi promosi" trigger={(open) => <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Materi</Button>}>
      {(close) => (
        <ActionForm action={createPromo} onSuccess={close} className="space-y-4">
          <Fields targets={targets} />
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function EditPromoButton({ p, targets }: { p: P; targets: Targets }) {
  return (
    <Modal title="Ubah materi" trigger={(open) => <Button variant="secondary" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>}>
      {(close) => (
        <ActionForm action={updatePromo} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={p.id} />
          <Fields p={p} targets={targets} />
          <div className="flex justify-end"><SubmitButton>Simpan perubahan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}
