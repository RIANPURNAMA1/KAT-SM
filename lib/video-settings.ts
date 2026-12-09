import "server-only";
import { prisma } from "@/lib/db";
import { VIDEO_TYPES } from "@/lib/video-storage";

export const VIDEO_ABS_MAX_MB = 2048; // batas keras agar disk tidak penuh karena salah isi
export const VIDEO_SETTING_KEYS = ["video_upload_enabled", "video_max_mb", "video_allowed_types"] as const;
export const ALL_VIDEO_EXTS = Object.values(VIDEO_TYPES).map((t) => t.ext.slice(1)); // mp4, webm, mov

export type VideoUploadConfig = { enabled: boolean; maxMb: number; exts: string[]; mimes: string[] };

/** Konfigurasi upload video yang diatur admin (Pengaturan). Default: aktif, 500 MB, semua format. */
export async function getVideoUploadConfig(): Promise<VideoUploadConfig> {
  const rows = await prisma.setting.findMany({ where: { key: { in: [...VIDEO_SETTING_KEYS] } } });
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const maxMb = Math.min(VIDEO_ABS_MAX_MB, Math.max(1, Math.floor(Number(s.video_max_mb)) || 500));
  const picked = (s.video_allowed_types ?? ALL_VIDEO_EXTS.join(",")).split(",").map((x) => x.trim()).filter((x) => ALL_VIDEO_EXTS.includes(x));
  const exts = picked.length ? picked : ALL_VIDEO_EXTS;
  const mimes = Object.entries(VIDEO_TYPES).filter(([, t]) => exts.includes(t.ext.slice(1))).map(([m]) => m);
  return { enabled: s.video_upload_enabled !== "0", maxMb, exts, mimes };
}
