"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UploadCloud } from "lucide-react";

const MAX_MB = 25;
const ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx";

/** Upload berkas materi (PDF/Word/Excel/PowerPoint) ke sebuah kelas, dengan bilah progres. */
export function CourseFileUploader({ courseId }: { courseId: number }) {
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (ref.current) ref.current.value = "";
    if (!f) return;
    setError("");
    if (f.size > MAX_MB * 1024 * 1024) return setError(`Ukuran file maksimal ${MAX_MB} MB.`);
    const fd = new FormData();
    fd.set("courseId", String(courseId));
    fd.set("file", f);
    const xhr = new XMLHttpRequest();
    setPct(0);
    xhr.open("POST", "/api/admin/course-files");
    xhr.setRequestHeader("x-upload", "1");
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) setPct(Math.round((ev.loaded / ev.total) * 100)); };
    xhr.onload = () => {
      setPct(null);
      try {
        const j = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && j.ok) router.refresh();
        else setError(j.error || "Upload gagal.");
      } catch { setError("Upload gagal."); }
    };
    xhr.onerror = () => { setPct(null); setError("Koneksi terputus saat upload."); };
    xhr.send(fd);
  }

  const uploading = pct !== null;
  return (
    <div>
      <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-sm text-slate-600 hover:bg-slate-100 ${uploading ? "pointer-events-none opacity-70" : ""}`}>
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
        {uploading ? `Mengunggah... ${pct}%` : `Upload berkas (PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX · maks ${MAX_MB} MB)`}
        <input ref={ref} type="file" accept={ACCEPT} className="hidden" onChange={onPick} disabled={uploading} />
      </label>
      {uploading && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} /></div>}
      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
