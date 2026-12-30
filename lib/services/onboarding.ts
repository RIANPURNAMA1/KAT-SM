import { prisma } from "../db";
import { isUploadedVideoUrl } from "../video-storage";

/** Setting "1" = SM-Class dibuka untuk member; selain itu Coming Soon. Diatur di admin Kelas Materi. */
export const SM_CLASS_SETTING = "sm_class_open";

export type OnboardingVideo = {
  id: number; title: string; description: string | null; url: string;
  kind: "youtube" | "file" | "embed";
  youtubeId?: string;
};

const YT = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

export const isHttpUrl = (u: string) => /^https?:\/\//i.test(u.trim());
/** URL video yang valid: link http(s) atau file hasil upload admin. */
export const isVideoUrl = (u: string) => isHttpUrl(u) || isUploadedVideoUrl(u.trim());

export function videoKind(url: string): Pick<OnboardingVideo, "kind" | "youtubeId"> {
  if (isUploadedVideoUrl(url)) return { kind: "file" };
  const yt = url.match(YT);
  if (yt) return { kind: "youtube", youtubeId: yt[1] };
  if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)) return { kind: "file" };
  return { kind: "embed" };
}

/** Video aktif untuk affiliate, berurutan. Hanya URL http(s) yang dipakai. */
export async function getOnboarding(affiliateId: number) {
  const [rows, vids, done, courseCount] = await Promise.all([
    prisma.setting.findMany({ where: { key: { in: ["affiliate_group_url", "affiliate_materials_url", "affiliate_eform_url", "affiliate_rank_url", SM_CLASS_SETTING] } } }),
    prisma.affiliateVideo.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.affiliateVideoProgress.findMany({ where: { affiliateId }, select: { videoId: true } }),
    prisma.course.count({ where: { isActive: true } }),
  ]);
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const safe = (u?: string) => (u && isHttpUrl(u) ? u.trim() : "");
  const videos: OnboardingVideo[] = vids
    .filter((v) => isVideoUrl(v.url))
    .map((v) => ({ id: v.id, title: v.title, description: v.description, url: v.url.trim(), ...videoKind(v.url.trim()) }));
  const doneIds = new Set(done.map((d) => d.videoId));
  const doneCount = videos.filter((v) => doneIds.has(v.id)).length;
  return {
    groupUrl: safe(s.affiliate_group_url), materialsUrl: safe(s.affiliate_materials_url), eformUrl: safe(s.affiliate_eform_url), rankUrl: safe(s.affiliate_rank_url),
    videos, doneIds,
    /** SM-Class dibuka admin dan sudah ada isinya (video selamat datang atau program pembelajaran). */
    smClassReady: s[SM_CLASS_SETTING] === "1" && (videos.length > 0 || courseCount > 0),
    doneCount,
    /** Orientasi beres (atau belum ada videonya): menu SM-Class terbuka. */
    selesai: doneCount >= videos.length,
  };
}
