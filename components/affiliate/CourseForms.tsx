"use client";

import { useState } from "react";
import { ImageIcon, Pencil, Plus } from "lucide-react";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { VideoFields } from "@/components/affiliate/VideoForms";
import { createCourse, createLesson, updateCourse, updateLesson } from "@/app/admin/kelas/actions";

type C = { id: number; title: string; description: string | null; coverUrl: string | null; badge?: string | null; isActive: boolean; requireSequence?: boolean };
type L = { id: number; title: string; description: string | null; url: string; durationMin: number | null; isActive: boolean };
type Cfg = { enabled: boolean; maxMb: number; exts: string[]; mimes: string[] };

function CourseFields({ c }: { c?: C }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const shown = preview ?? (remove ? null : c?.coverUrl ?? null);
  return (
    <div className="space-y-3">
      <Field label="Judul kelas" required><Input name="title" defaultValue={c?.title} required maxLength={150} placeholder="Mis. Dasar Promosi untuk Pemula" /></Field>
      <Field label="Deskripsi singkat"><Textarea name="description" defaultValue={c?.description ?? ""} maxLength={1000} className="min-h-[80px]" placeholder="Apa yang akan dipelajari di kelas ini?" /></Field>
      <Field label="Label isi (opsional)"><Input name="badge" defaultValue={c?.badge ?? ""} maxLength={60} placeholder="Mis. 7 bab • 25 artikel. Kosong = jumlah topik dihitung otomatis" /></Field>
      <div>
        <span className="mb-1.5 block text-xs font-semibold text-ink-700">Sampul kelas (opsional)</span>
        <div className="flex items-center gap-3">
          <div className="grid h-20 w-32 shrink-0 place-items-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 text-slate-400">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {shown ? <img src={shown} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="h-6 w-6" />}
          </div>
          <div className="space-y-1.5 text-xs">
            <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} className="block w-full text-xs" />
            {c?.coverUrl && <label className="flex items-center gap-1.5 text-slate-600"><input type="checkbox" name="removeCover" value="1" checked={remove} onChange={(e) => setRemove(e.target.checked)} /> Hapus sampul</label>}
            <p className="text-slate-400">Disarankan rasio 16:9. JPG, PNG, atau WEBP, maks 4MB.</p>
          </div>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="isActive" defaultChecked={c ? c.isActive : true} className="h-4 w-4 rounded border-slate-300" /> Tampilkan ke member</label>
      <label className="flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" name="requireSequence" defaultChecked={c ? c.requireSequence !== false : true} className="mt-0.5 h-4 w-4 rounded border-slate-300" /> <span>Wajib berurutan<span className="block text-xs text-slate-400">Member harus menonton video sampai selesai sebelum video berikutnya terbuka. Urutan mengikuti daftar video di bawah.</span></span></label>
    </div>
  );
}

export function CreateCourseButton() {
  return (
    <Modal title="Buat kelas" trigger={(open) => <Button onClick={open}><Plus className="h-4 w-4" /> Buat Kelas</Button>}>
      {(close) => (
        <ActionForm action={createCourse} onSuccess={close} className="space-y-4">
          <CourseFields />
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function EditCourseButton({ c }: { c: C }) {
  return (
    <Modal title="Ubah kelas" trigger={(open) => <Button variant="secondary" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>}>
      {(close) => (
        <ActionForm action={updateCourse} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={c.id} />
          <CourseFields c={c} />
          <div className="flex justify-end"><SubmitButton>Simpan perubahan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

const Duration = ({ v }: { v?: number | null }) => (
  <Field label="Durasi (menit, opsional)"><Input name="durationMin" type="number" min={1} max={600} defaultValue={v ?? ""} placeholder="Mis. 12" /></Field>
);

export function CreateLessonButton({ courseId, cfg }: { courseId: number; cfg: Cfg }) {
  return (
    <Modal title="Tambah materi" trigger={(open) => <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Materi</Button>}>
      {(close) => (
        <ActionForm action={createLesson} onSuccess={close} className="space-y-4">
          <input type="hidden" name="courseId" value={courseId} />
          <VideoFields materi cfg={cfg} extra={<Duration />} />
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function EditLessonButton({ l, cfg }: { l: L; cfg: Cfg }) {
  return (
    <Modal title="Ubah materi" trigger={(open) => <Button variant="secondary" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>}>
      {(close) => (
        <ActionForm action={updateLesson} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={l.id} />
          <VideoFields materi v={l} cfg={cfg} extra={<Duration v={l.durationMin} />} />
          <div className="flex justify-end"><SubmitButton>Simpan perubahan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}
