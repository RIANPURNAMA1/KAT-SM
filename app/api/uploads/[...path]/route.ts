import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROOT = path.join(process.cwd(), "public", "uploads");
const MIME: Record<string, string> = {
  ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".pdf": "application/pdf", ".svg": "image/svg+xml",
};

/**
 * Sajikan file upload (/uploads/...) langsung dari disk. `next start` hanya melayani file public/ yang sudah ada
 * saat build, jadi gambar yang di-upload sesudahnya akan 404 tanpa route ini (lihat rewrite di next.config.mjs).
 */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const full = path.resolve(ROOT, ...parts);
  const mime = MIME[path.extname(full).toLowerCase()];
  if (!mime || !full.startsWith(ROOT + path.sep)) return new NextResponse("Not found", { status: 404 });
  let data: Buffer;
  try { data = await readFile(full); } catch { return new NextResponse("Not found", { status: 404 }); }
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": mime,
      // nama file acak & tidak pernah ditimpa, aman di-cache lama
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ...(mime === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {}),
    },
  });
}
