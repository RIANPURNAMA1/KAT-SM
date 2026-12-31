import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCurrentAdmin } from "@/lib/auth";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { prisma } from "@/lib/db";
import { getOnboarding } from "@/lib/services/onboarding";
import { FILE_DIR, FILE_MIME, FILE_RE } from "@/lib/course-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Berkas materi (admin atau affiliate yang login & disetujui). Berkas biasa diunduh dengan nama aslinya.
 * PDF e-book hanya untuk viewer SM-Class: tidak bisa dibuka langsung di tab browser dan tidak dikirim sebagai unduhan.
 */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!FILE_RE.test(file)) return new NextResponse("Not found", { status: 404 });
  const admin = await getCurrentAdmin();
  const aff = admin ? null : await getCurrentAffiliate();
  if (!admin && aff?.status !== "APPROVED") return new NextResponse("Unauthorized", { status: 401 });
  const row = await prisma.courseFile.findUnique({ where: { stored: file }, include: { lessons: { select: { kind: true, isActive: true, isPublished: true, course: { select: { isActive: true, comingSoon: true } } } } } });
  if (!row) return new NextResponse("Not found", { status: 404 });
  if (aff) {
    // E-book yang belum terbit tidak bisa diambil lewat alamat berkasnya; orientasi juga harus sudah selesai.
    if (row.lessons.length && !row.lessons.some((l) => l.isActive && l.isPublished && l.course.isActive && !l.course.comingSoon)) return new NextResponse("Not found", { status: 404 });
    if (!(await getOnboarding(aff.id)).selesai) return new NextResponse("Forbidden", { status: 403 });
  }
  // E-book dibaca lewat viewer (fetch). Membuka alamatnya langsung (tab baru, iframe, embed) ditolak.
  const ebook = row.lessons.some((l) => l.kind === "EBOOK");
  const tujuan = req.headers.get("sec-fetch-dest");
  if (ebook && aff && tujuan && tujuan !== "empty") return new NextResponse("Forbidden", { status: 403 });
  let data: Buffer;
  try { data = await readFile(path.join(FILE_DIR, file)); } catch { return new NextResponse("Not found", { status: 404 }); }
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": FILE_MIME[path.extname(file)] ?? "application/octet-stream",
      ...(ebook ? {} : { "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}` }),
      "Cache-Control": ebook ? "private, no-store" : "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
