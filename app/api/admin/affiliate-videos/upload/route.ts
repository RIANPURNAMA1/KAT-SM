import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, open, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { getCurrentAdmin, can } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { VIDEO_DIR, VIDEO_TYPES, VIDEO_URL_PREFIX, looksLikeVideo } from "@/lib/video-storage";
import { getVideoUploadConfig } from "@/lib/video-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const err = (message: string, status = 400) => NextResponse.json({ ok: false, error: message }, { status });

/**
 * Upload video onboarding. Body = isi file mentah (bukan multipart) yang di-stream ke disk,
 * sehingga file ratusan MB tidak memenuhi memori dan tidak kena batas 5 MB Server Actions.
 */
export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return err("Sesi berakhir, silakan login ulang.", 401);
  if (!can(admin, "affiliate", "create") && !can(admin, "affiliate", "update")) return err("Anda tidak memiliki izin.", 403);
  if (req.headers.get("x-upload") !== "1") return err("Permintaan tidak valid.", 400); // memaksa preflight CORS (anti-CSRF)

  const cfg = await getVideoUploadConfig();
  if (!cfg.enabled) return err("Upload video dinonaktifkan di Pengaturan. Gunakan link video.", 403);
  const VIDEO_MAX_BYTES = cfg.maxMb * 1024 * 1024;

  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const spec = cfg.mimes.includes(type) ? VIDEO_TYPES[type] : undefined;
  if (!spec) return err(`Format tidak didukung. Gunakan ${cfg.exts.map((e) => e.toUpperCase()).join(", ")}.`);
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > VIDEO_MAX_BYTES) return err(`Ukuran video maksimal ${VIDEO_MAX_BYTES / 1024 / 1024} MB.`, 413);
  if (!req.body) return err("File kosong.");

  await mkdir(VIDEO_DIR, { recursive: true });
  const id = crypto.randomBytes(12).toString("hex");
  const tmp = path.join(VIDEO_DIR, `${id}.part`);
  const finalName = `${id}${spec.ext}`;
  let size = 0;
  const limiter = new Transform({
    transform(chunk, _enc, cb) {
      size += chunk.length;
      if (size > VIDEO_MAX_BYTES) cb(new Error("TOO_BIG"));
      else cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body as never), limiter, createWriteStream(tmp));
    if (size === 0) throw new Error("EMPTY");
    const fh = await open(tmp, "r");
    const head = Buffer.alloc(16);
    await fh.read(head, 0, 16, 0);
    await fh.close();
    if (!looksLikeVideo(head)) throw new Error("NOT_VIDEO");
    await rename(tmp, path.join(VIDEO_DIR, finalName));
  } catch (e) {
    await unlink(tmp).catch(() => {});
    const m = e instanceof Error ? e.message : "";
    if (m === "TOO_BIG") return err(`Ukuran video maksimal ${VIDEO_MAX_BYTES / 1024 / 1024} MB.`, 413);
    if (m === "EMPTY") return err("File kosong.");
    if (m === "NOT_VIDEO") return err("Isi file bukan video yang valid.");
    console.error(e);
    return err("Upload gagal. Coba lagi.", 500);
  }
  await audit(admin, "AFFILIATE_VIDEO_UPLOADED", "affiliate", null, null, { file: finalName, bytes: size });
  return NextResponse.json({ ok: true, url: VIDEO_URL_PREFIX + finalName, bytes: size });
}
