import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ALLOWED: Record<string, string> = {
  "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "application/pdf": ".pdf",
};
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Simpan file upload (bukti bayar, banner, gambar LP) ke public/uploads/<folder>/.
 * Mengembalikan URL publik (/uploads/...) atau null jika tidak ada file.
 * Validasi tipe (gambar/PDF) dan ukuran (maks 4MB); nama file acak.
 */
export async function saveUpload(file: FormDataEntryValue | null, folder: "proofs" | "banners" | "pages" | "misc" | "promo" | "avatars" | "poster-ai"): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  const ext = ALLOWED[file.type];
  if (!ext) throw new Error("Format file tidak didukung (hanya JPG, PNG, WEBP, GIF, PDF).");
  if (file.size > MAX_BYTES) throw new Error("Ukuran file maksimal 4MB.");
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${folder}/${name}`;
}
