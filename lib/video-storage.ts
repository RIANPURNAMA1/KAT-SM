import path from "node:path";

// Video onboarding yang diunggah admin disimpan DI LUAR public/ dan disajikan lewat
// /api/media/videos/<file> (butuh sesi login, mendukung Range untuk seek).
export const VIDEO_DIR = path.join(process.cwd(), "storage", "affiliate-videos");
export const VIDEO_MAX_BYTES = 500 * 1024 * 1024; // 500 MB
export const VIDEO_URL_PREFIX = "/api/media/videos/";

export const VIDEO_TYPES: Record<string, { ext: string; mime: string }> = {
  "video/mp4": { ext: ".mp4", mime: "video/mp4" },
  "video/webm": { ext: ".webm", mime: "video/webm" },
  "video/quicktime": { ext: ".mov", mime: "video/quicktime" },
};
export const EXT_MIME: Record<string, string> = { ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime" };

export const VIDEO_FILE_RE = /^[a-f0-9]{24}\.(mp4|webm|mov)$/;

export function isUploadedVideoUrl(url: string) {
  return url.startsWith(VIDEO_URL_PREFIX) && VIDEO_FILE_RE.test(url.slice(VIDEO_URL_PREFIX.length));
}

/** Cek signature file agar yang tersimpan benar-benar video (bukan sekadar nama .mp4). */
export function looksLikeVideo(head: Buffer): boolean {
  if (head.length < 12) return false;
  if (head.subarray(4, 8).toString("latin1") === "ftyp") return true; // mp4 / mov
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return true; // webm / mkv
  return false;
}
