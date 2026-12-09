import path from "node:path";

// Berkas materi disimpan DI LUAR public/ dan disajikan lewat /api/media/files/<file> (butuh sesi login).
export const FILE_DIR = path.join(process.cwd(), "storage", "course-files");
export const FILE_MAX_BYTES = 25 * 1024 * 1024; // 25 MB
export const FILE_RE = /^[a-f0-9]{24}\.(pdf|docx?|xlsx?|pptx?)$/;

export const FILE_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export const FILE_EXTS = Object.keys(FILE_MIME);

/** Cek signature: PDF "%PDF", file Office baru (docx/xlsx/pptx) = ZIP "PK", Office lama = OLE2. */
export function looksLikeDoc(ext: string, head: Buffer): boolean {
  if (ext === ".pdf") return head.subarray(0, 4).toString("latin1") === "%PDF";
  if (ext.endsWith("x")) return head[0] === 0x50 && head[1] === 0x4b;
  return head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;
}
