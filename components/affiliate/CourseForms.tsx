"use client";

import { useState } from "react";
import { ImageIcon, Pencil, Plus } from "lucide-react";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { VideoSource } from "@/components/affiliate/VideoForms";
import { createCourse, createLesson, createSection, updateCourse, updateLesson, updateSection } from "@/app/admin/kelas/actions";
import { KINDS, LAYOUTS, type Kind } from "@/lib/sm-class-jenis";

type C = { id: number; title: string; description: string | null; coverUrl: string | null; badge?: string | null; layout?: string; isActive: boolean; requireSequence?: boolean; comingSoon?: boolean };
type L = { id: number; title: string; kind: string; sectionId: number | null; description: string | null; body: string | null; url: string; fileId: number | null; author?: string | null; durationMin: number | null; isActive: boolean; isPublished: boolean };
type Opsi = { id: number; title: string };
type B = { id: number; title: string; label: string | null; subtitle: string | null; description: string | null; plannedCount: number; isReference: boolean };
type Cfg = { enabled: boolean; maxMb: number; exts: string[]; mimes: string[] };

function CourseFields({ c }: { c?: C }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const shown = preview ?? (remove ? null : c?.coverUrl ?? null);
  return (
    <div className="space-y-3">
      <Field label="Judul kelas" required><Input name="title" defaultValue={c?.title} required maxLength={150} placeholder="Mis. Dasar Promosi untuk Pemula" /></Field>
      <Field label="Deskripsi singkat"><Textarea name="description" defaultValue={c?.description ?? ""} maxLength={1000} className="min-h-[80px]" placeholder="Apa yang akan dipelajari di kelas ini?" /></Field>
      <Field label="Susunan halaman" hint="Bab, level, dan kategori dibuat di halaman Kelola Materi."><Select name="layout" defaultValue={c?.layout ?? "LIST"}>{Object.entries(LAYOUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <Field label="Label isi (opsional)"><Input name="badge" defaultValue={c?.badge ?? ""} maxLength={60} placeholder="Mis. 7 bab • 25 artikel. Kosong = dihitung otomatis" /></Field>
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
      <label className="flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" name="comingSoon" defaultChecked={c?.comingSoon ?? false} className="mt-0.5 h-4 w-4 rounded border-slate-300" /> <span>Coming Soon<span className="block text-xs text-slate-400">Kartu menu tampil abu dengan badge kuning Coming Soon, tidak bisa diklik member, dan tidak dihitung dalam progres belajar. Hapus centang bila materinya sudah siap.</span></span></label>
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

const Centang = ({ name, on, children }: { name: string; on: boolean; children: React.ReactNode }) => (
  <label className="flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" name={name} defaultChecked={on} className="mt-0.5 h-4 w-4 rounded border-slate-300" /> <span>{children}</span></label>
);

function LessonFields({ l, cfg, bagian, pdf, jenis }: { l?: L; cfg: Cfg; bagian: Opsi[]; pdf: Opsi[]; jenis: Kind }) {
  const [kind, setKind] = useState<string>(l?.kind ?? jenis);
  return (
    <div className="space-y-3">
      <Field label="Judul materi" required><Input name="title" defaultValue={l?.title} required maxLength={150} placeholder="Mis. Cara Follow-up" /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Jenis materi"><Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        {bagian.length > 0 && <Field label="Bab / level / kategori"><Select name="sectionId" defaultValue={l?.sectionId ?? ""}><option value="">Tanpa kelompok</option>{bagian.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</Select></Field>}
      </div>
      {kind === "VIDEO" && <><VideoSource awal={l?.kind === "VIDEO" ? l.url : ""} cfg={cfg} /><Field label="Durasi (menit, opsional)"><Input name="durationMin" type="number" min={1} max={600} defaultValue={l?.durationMin ?? ""} placeholder="Mis. 12" /></Field></>}
      {kind === "ARTICLE" && <Field label="Isi artikel" hint="Baris baru dan paragraf ditampilkan apa adanya."><Textarea name="body" defaultValue={l?.body ?? ""} maxLength={20000} className="min-h-[220px]" /></Field>}
      {kind === "EBOOK" && <Field label="Penulis"><Input name="author" defaultValue={l?.author ?? ""} maxLength={100} placeholder="Mis. David J. Schwartz" /></Field>}
      {kind === "EBOOK" && <Field label="File PDF" hint={pdf.length ? "Daftar ini berasal dari bagian Berkas materi di halaman kelas." : "Belum ada PDF. Unggah dulu di bagian Berkas materi pada halaman kelas ini."}><Select name="fileId" defaultValue={l?.fileId ?? ""}><option value="">Belum ada</option>{pdf.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}</Select></Field>}
      {kind === "LINK" && <Field label="Tautan"><Input name="url" type="url" defaultValue={l?.kind === "LINK" ? l.url : ""} maxLength={500} placeholder="https://..." /></Field>}
      <Field label={kind === "EBOOK" ? "Deskripsi singkat (tampil di kartu e-book)" : "Tentang materi (opsional)"}><Textarea name="description" defaultValue={l?.description ?? ""} maxLength={1000} className="min-h-[70px]" /></Field>
      <div className="space-y-2 rounded-md border border-slate-200 p-3">
        <Centang name="isPublished" on={l?.isPublished ?? false}><b>Terbitkan.</b> Isi, klaim produk/penghasilan, dan izin materi sudah ditinjau dan disetujui PIC. Bila tidak dicentang, member hanya melihat judulnya dengan status Coming Soon.</Centang>
        <Centang name="isActive" on={l?.isActive ?? true}>Tampilkan judul ke member</Centang>
      </div>
    </div>
  );
}

export function CreateLessonButton({ courseId, ...f }: { courseId: number; cfg: Cfg; bagian: Opsi[]; pdf: Opsi[]; jenis: Kind }) {
  return (
    <Modal title="Tambah materi" trigger={(open) => <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Materi</Button>}>
      {(close) => (
        <ActionForm action={createLesson} onSuccess={close} className="space-y-4">
          <input type="hidden" name="courseId" value={courseId} />
          <LessonFields {...f} />
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function EditLessonButton({ l, ...f }: { l: L; cfg: Cfg; bagian: Opsi[]; pdf: Opsi[]; jenis: Kind }) {
  return (
    <Modal title="Ubah materi" trigger={(open) => <Button variant="secondary" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>}>
      {(close) => (
        <ActionForm action={updateLesson} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={l.id} />
          <LessonFields l={l} {...f} />
          <div className="flex justify-end"><SubmitButton>Simpan perubahan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

/** Tambah atau ubah bab / level / kategori. */
export function SectionButton({ courseId, b }: { courseId: number; b?: B }) {
  return (
    <Modal title={b ? "Ubah kelompok" : "Tambah bab / level / kategori"} trigger={(open) => b ? <Button variant="secondary" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button> : <Button variant="secondary" onClick={open}><Plus className="h-4 w-4" /> Tambah Kelompok</Button>}>
      {(close) => (
        <ActionForm action={b ? updateSection : createSection} onSuccess={close} className="space-y-4">
          <input type="hidden" name={b ? "id" : "courseId"} value={b?.id ?? courseId} />
          <div className="space-y-3">
            <Field label="Nama" required><Input name="title" defaultValue={b?.title} required maxLength={150} placeholder="Mis. Mulai Dari Sini" /></Field>
            <Field label="Deskripsi (opsional)"><Textarea name="description" defaultValue={b?.description ?? ""} maxLength={500} className="min-h-[70px]" /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Teks label (opsional)" hint="Tampil di kartu level."><Input name="label" defaultValue={b?.label ?? ""} maxLength={60} placeholder="Mis. Mulai dari sini" /></Field>
              <Field label="Subjudul (opsional)"><Input name="subtitle" defaultValue={b?.subtitle ?? ""} maxLength={150} placeholder="Mis. Bekal Member Baru" /></Field>
            </div>
            <Field label="Jumlah materi yang direncanakan" hint="Dipakai selama judul materinya belum diisi semua."><Input name="plannedCount" type="number" min={0} max={500} defaultValue={b?.plannedCount ?? 0} /></Field>
            <Centang name="isReference" on={b?.isReference ?? false}>Referensi tambahan (tidak dihitung dalam progres)</Centang>
          </div>
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}
