import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { getCurrentAdmin, can } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { FILE_DIR, FILE_EXTS, FILE_MAX_BYTES, looksLikeDoc } from "@/lib/course-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const err = (message: string, status = 400) => NextResponse.json({ ok: false, error: message }, { status });

/** Upload berkas materi (PDF/Word/Excel/PowerPoint) ke sebuah kelas. Multipart: courseId + file. */
export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return err("Sesi berakhir, silakan login ulang.", 401);
  if (!can(admin, "affiliate", "create") && !can(admin, "affiliate", "update")) return err("Anda tidak memiliki izin.", 403);
  if (req.headers.get("x-upload") !== "1") return err("Permintaan tidak valid.", 400);

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > FILE_MAX_BYTES + 100_000) return err("Ukuran file maksimal 25 MB.", 413);
  let fd: FormData;
  try { fd = await req.formData(); } catch { return err("Upload gagal dibaca."); }
  const courseId = Number(fd.get("courseId"));
  const file = fd.get("file");
  if (!Number.isInteger(courseId)) return err("Kelas tidak valid.");
  if (!file || typeof file === "string" || file.size === 0) return err("Pilih file terlebih dahulu.");
  if (file.size > FILE_MAX_BYTES) return err("Ukuran file maksimal 25 MB.", 413);
  const ext = path.extname(file.name).toLowerCase();
  if (!FILE_EXTS.includes(ext)) return err("Format tidak didukung. Gunakan PDF, DOC, DOCX, XLS, XLSX, PPT, atau PPTX.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!looksLikeDoc(ext, buf.subarray(0, 8))) return err("Isi file tidak sesuai dengan format yang dipilih.");
  if (!(await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }))) return err("Kelas tidak ditemukan.", 404);

  await mkdir(FILE_DIR, { recursive: true });
  const stored = `${crypto.randomBytes(12).toString("hex")}${ext}`;
  await writeFile(path.join(FILE_DIR, stored), buf);
  const name = file.name.replace(/[\\/\r\n]/g, "_").slice(0, 200);
  const row = await prisma.courseFile.create({ data: { courseId, name, stored, size: file.size } });
  await audit(admin, "COURSE_FILE_UPLOADED", "affiliate", row.id, null, { courseId, name });
  revalidatePath(`/admin/kelas/${courseId}`);
  revalidatePath("/affiliate/kelas", "layout");
  return NextResponse.json({ ok: true, id: row.id });
}
