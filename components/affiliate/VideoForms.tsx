"use client";

import { useRef, useState } from "react";
import { Pencil, Plus, UploadCloud, X } from "lucide-react";
import { ActionForm, Modal, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { createVideo, updateVideo } from "@/app/admin/affiliate-videos/actions";

type V = { id: number; title: string; description: string | null; url: string; isActive: boolean };

type Cfg = { enabled: boolean; maxMb: number; exts: string[]; mimes: string[] };
const UPLOAD_URL = "/api/admin/affiliate-videos/upload";
const isUploaded = (u: string) => u.startsWith("/api/media/videos/");

/** Upload file video mentah via XHR (ada progress). Mengembalikan URL internal. */
function uploadVideo(file: File, onProgress: (pct: number) => void): { promise: Promise<string>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<string>((resolve, reject) => {
    xhr.open("POST", UPLOAD_URL);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("x-upload", "1");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      try {
        const j = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && j.ok) resolve(j.url);
        else reject(new Error(j.error || "Upload gagal."));
      } catch { reject(new Error("Upload gagal.")); }
    };
    xhr.onerror = () => reject(new Error("Koneksi terputus saat upload."));
    xhr.onabort = () => reject(new Error("Upload dibatalkan."));
    xhr.send(file);
  });
  return { promise, abort: () => xhr.abort() };
}

/** materi = dipakai di Kelas Materi: video boleh kosong (topik kurikulum / bacaan). */
export function VideoFields({ v, cfg, extra, materi }: { v?: V; cfg: Cfg; extra?: React.ReactNode; materi?: boolean }) {
  const [url, setUrl] = useState(v?.url ?? "");
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState("");
  const abortRef = useRef<(() => void) | null>(null);
  const uploading = pct !== null;

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setError("");
    if (!cfg.mimes.includes(f.type)) return setError(`Format tidak didukung. Gunakan ${cfg.exts.map((x) => x.toUpperCase()).join(", ")}.`);
    if (f.size > cfg.maxMb * 1024 * 1024) return setError(`Ukuran video maksimal ${cfg.maxMb} MB.`);
    setPct(0);
    const { promise, abort } = uploadVideo(f, setPct);
    abortRef.current = abort;
    try { setUrl(await promise); } catch (err) { setError(err instanceof Error ? err.message : "Upload gagal."); }
    finally { setPct(null); abortRef.current = null; }
  }

  return (
    <div className="space-y-3">
      <Field label={materi ? "Judul materi" : "Judul video"} required><Input name="title" defaultValue={v?.title} required maxLength={150} placeholder="Mis. Video Pembukaan" /></Field>

      <div>
        <span className="mb-1.5 block text-xs font-semibold text-ink-700">Sumber video {materi ? <span className="font-normal text-slate-400">(boleh dikosongkan bila belum ada)</span> : <span className="text-rose-500">*</span>}</span>
        <div className="rounded-md border border-slate-200 p-3">
          {cfg.enabled ? (<>
          <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-sm text-slate-600 hover:bg-slate-100 ${uploading ? "pointer-events-none opacity-60" : ""}`}>
            <UploadCloud className="h-4 w-4" />
            {uploading ? `Mengunggah... ${pct}%` : `Upload file video (${cfg.exts.map((x) => x.toUpperCase()).join(" / ")}, maks. ${cfg.maxMb} MB)`}
            <input type="file" accept={cfg.mimes.join(",")} className="hidden" onChange={onPick} disabled={uploading} />
          </label>
          {uploading && (
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} /></div>
              <button type="button" onClick={() => abortRef.current?.()} className="text-xs text-rose-600 hover:underline">Batal</button>
            </div>
          )}
          {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
          <p className="my-2 text-center text-[11px] uppercase tracking-wide text-slate-400">atau tempel link</p>
          </>) : <p className="mb-2 text-xs text-slate-500">Upload file dinonaktifkan di Pengaturan. Tempel link video.</p>}
          <div className="flex items-center gap-2">
            <Input name="url" value={url} onChange={(e) => setUrl(e.target.value)} required={!materi} placeholder="https://www.youtube.com/watch?v=..." />
            {url && <button type="button" onClick={() => setUrl("")} aria-label="Kosongkan" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-slate-200 text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>}
          </div>
          {isUploaded(url) && <p className="mt-2 text-xs text-emerald-600">File terunggah dan siap disimpan. Klik Simpan untuk menerapkannya.</p>}
          <p className="mt-1 text-[11px] text-slate-400">Link YouTube lebih ringan untuk banyak penonton. File upload disimpan di server dan hanya bisa diputar member yang login.</p>
        </div>
      </div>

      {extra}
      <Field label={materi ? "Deskripsi / isi bacaan (opsional)" : "Deskripsi (opsional)"}><Textarea name="description" defaultValue={v?.description ?? ""} maxLength={materi ? 1000 : 500} className="min-h-[70px]" /></Field>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" name="isActive" defaultChecked={v ? v.isActive : true} className="h-4 w-4 rounded border-slate-300" />
        Tampilkan ke member
      </label>
    </div>
  );
}

export function CreateVideoButton({ cfg }: { cfg: Cfg }) {
  return (
    <Modal title="Tambah video" trigger={(open) => <Button onClick={open}><Plus className="h-4 w-4" /> Tambah Video</Button>}>
      {(close) => (
        <ActionForm action={createVideo} onSuccess={close} className="space-y-4">
          <VideoFields cfg={cfg} />
          <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}

export function EditVideoButton({ v, cfg }: { v: V; cfg: Cfg }) {
  return (
    <Modal title="Ubah video" trigger={(open) => <Button variant="secondary" size="sm" onClick={open}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>}>
      {(close) => (
        <ActionForm action={updateVideo} onSuccess={close} className="space-y-4">
          <input type="hidden" name="id" value={v.id} />
          <VideoFields v={v} cfg={cfg} />
          <div className="flex justify-end"><SubmitButton>Simpan perubahan</SubmitButton></div>
        </ActionForm>
      )}
    </Modal>
  );
}
