import { NextResponse } from "next/server";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { getCurrentAdmin } from "@/lib/auth";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { EXT_MIME, VIDEO_DIR, VIDEO_FILE_RE } from "@/lib/video-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sajikan video upload (admin atau affiliate yang login & disetujui), dengan dukungan Range agar bisa di-seek. */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!VIDEO_FILE_RE.test(file)) return new NextResponse("Not found", { status: 404 });

  const admin = await getCurrentAdmin();
  if (!admin) {
    const aff = await getCurrentAffiliate();
    if (!aff || aff.status !== "APPROVED") return new NextResponse("Unauthorized", { status: 401 });
  }

  const full = path.join(VIDEO_DIR, file);
  let size: number;
  try { size = (await stat(full)).size; } catch { return new NextResponse("Not found", { status: 404 }); }
  const mime = EXT_MIME[path.extname(file)] ?? "application/octet-stream";
  const base = { "Content-Type": mime, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" };

  const range = req.headers.get("range");
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    end = Math.min(end, size - 1);
    if (start > end || start >= size) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    start = Math.max(0, start);
    const stream = Readable.toWeb(createReadStream(full, { start, end })) as ReadableStream;
    return new NextResponse(stream, { status: 206, headers: { ...base, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  const stream = Readable.toWeb(createReadStream(full)) as ReadableStream;
  return new NextResponse(stream, { status: 200, headers: { ...base, "Content-Length": String(size) } });
}
