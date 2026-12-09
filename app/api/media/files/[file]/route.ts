import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCurrentAdmin } from "@/lib/auth";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { prisma } from "@/lib/db";
import { FILE_DIR, FILE_MIME, FILE_RE } from "@/lib/course-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Unduh berkas materi (admin atau affiliate yang login & disetujui), dengan nama asli file. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!FILE_RE.test(file)) return new NextResponse("Not found", { status: 404 });
  const admin = await getCurrentAdmin();
  if (!admin) {
    const aff = await getCurrentAffiliate();
    if (!aff || aff.status !== "APPROVED") return new NextResponse("Unauthorized", { status: 401 });
  }
  const row = await prisma.courseFile.findUnique({ where: { stored: file } });
  if (!row) return new NextResponse("Not found", { status: 404 });
  let data: Buffer;
  try { data = await readFile(path.join(FILE_DIR, file)); } catch { return new NextResponse("Not found", { status: 404 }); }
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": FILE_MIME[path.extname(file)] ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}`,
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
