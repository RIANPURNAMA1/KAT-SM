import "server-only";
import crypto from "node:crypto";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { DESAIN_DIR } from "../poster-template";
import path from "node:path";
import { prisma } from "../db";

/**
 * Poster AI: gambar dibuat sepenuhnya dari prompt admin lewat OpenAI Images API.
 * Logo / gambar referensi (opsional) dikirim ke endpoint edits agar AI memakainya di poster.
 * Butuh OPENAI_API_KEY. Model: OPENAI_IMAGE_MODEL (bawaan gpt-image-2.6-sunburst, detail & teks lebih rapi)
 * untuk kualitas sedang/tinggi; OPENAI_IMAGE_MODEL_CEPAT (bawaan gpt-image-2.6-flare, lebih cepat) untuk kualitas "Cepat".
 * Catatan: gpt-image-1 sudah dimatikan OpenAI (23 Okt 2026).
 */

/**
 * Fitur dikunci sementara ("Coming soon"). Ubah ke false untuk membuka kembali,
 * atau set POSTER_AI_OPEN=1 di .env untuk mencoba di server tertentu.
 */
export const POSTER_AI_COMING_SOON = true;
export const posterAiTerkunci = () => POSTER_AI_COMING_SOON && process.env.POSTER_AI_OPEN !== "1";

export const posterAiEnabled = () => Boolean(process.env.OPENAI_API_KEY);
export const posterAiModel = (quality?: string) =>
  quality === "low"
    ? process.env.OPENAI_IMAGE_MODEL_CEPAT || "gpt-image-2.6-flare"
    : process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-sunburst";
/** Batas gambar per admin per hari (kontrol biaya). */
export const posterAiLimitHarian = () => Math.max(1, Number(process.env.POSTER_AI_LIMIT_HARIAN) || 40);

export const UKURAN = {
  "1024x1024": "Persegi 1:1 — feed Instagram/Facebook",
  "1024x1536": "Potret 2:3 — poster, story",
  "1536x1024": "Lanskap 3:2 — banner",
} as const;
export const KUALITAS = { low: "Cepat (draf)", medium: "Sedang", high: "Tinggi (paling detail, paling lama)" } as const;
export type Ukuran = keyof typeof UKURAN;
export type Kualitas = keyof typeof KUALITAS;

export const POSTER_DIR = "/uploads/poster-ai/";
const ABS = (url: string) => path.join(process.cwd(), "public", url);
/** Proses yang lebih lama dari ini dianggap gagal (mis. server restart saat generate). */
export const BATAS_PROSES_MS = 10 * 60_000;

async function simpanGambar(b64: string, ext = "png") {
  const dir = ABS(POSTER_DIR);
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(b64, "base64"));
  return `${POSTER_DIR}${name}`;
}

/** Desain referensi yang tersedia: semua gambar di public/refrensi design ai/ (urut nama). */
export async function daftarDesain(): Promise<{ file: string; url: string; src: string }[]> {
  const files = await readdir(ABS(DESAIN_DIR)).catch(() => [] as string[]);
  return files
    .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
    .sort((a, b) => a.localeCompare(b))
    .map((f) => ({ file: f, url: `${DESAIN_DIR}${f}`, src: encodeURI(`${DESAIN_DIR}${f}`) }));
}

/** Hapus file poster/referensi milik fitur ini (aman: hanya di folder poster-ai). */
export async function hapusFile(urls: string[]) {
  for (const u of urls) {
    if (!u.startsWith(POSTER_DIR) || /[\\/]\.\./.test(u)) continue;
    await unlink(ABS(u)).catch(() => {});
  }
}

const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };

async function panggilOpenAI(job: { prompt: string; size: string; quality: string; jumlah: number; referensi: string[] }) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY belum diisi.");
  const model = posterAiModel(job.quality);
  const signal = AbortSignal.timeout(5 * 60_000);
  let res: Response;
  if (job.referensi.length) {
    // Dengan logo / gambar referensi: endpoint edits (multipart), beberapa gambar sekaligus lewat image[].
    const fd = new FormData();
    fd.set("model", model);
    fd.set("prompt", job.prompt);
    fd.set("size", job.size);
    fd.set("quality", job.quality);
    fd.set("n", String(job.jumlah));
    for (const url of job.referensi) {
      const buf = await readFile(ABS(url));
      const type = MIME[path.extname(url).toLowerCase()] ?? "image/png";
      fd.append("image[]", new Blob([new Uint8Array(buf)], { type }), path.basename(url));
    }
    res = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: fd, signal });
  } else {
    res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, prompt: job.prompt, size: job.size, quality: job.quality, n: job.jumlah }),
      signal,
    });
  }
  const json = (await res.json().catch(() => null)) as { data?: { b64_json?: string }[]; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(json?.error?.message || `OpenAI HTTP ${res.status}`);
  const imgs = (json?.data ?? []).map((d) => d.b64_json).filter((x): x is string => Boolean(x));
  if (!imgs.length) throw new Error("OpenAI tidak mengembalikan gambar.");
  return imgs;
}

/** Jalankan satu pekerjaan generate (dipanggil di latar belakang setelah form dikirim). */
export async function jalankanPosterAi(id: number) {
  const job = await prisma.posterAi.findUnique({ where: { id } });
  if (!job || job.status !== "PROSES") return;
  try {
    const imgs = await panggilOpenAI({
      prompt: job.prompt, size: job.size, quality: job.quality, jumlah: job.jumlah,
      referensi: Array.isArray(job.referensi) ? (job.referensi as string[]) : [],
    });
    const hasil: string[] = [];
    for (const b64 of imgs) hasil.push(await simpanGambar(b64));
    await prisma.posterAi.update({ where: { id }, data: { status: "SELESAI", hasil, selesaiAt: new Date() } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[poster-ai]", id, msg);
    await prisma.posterAi.update({ where: { id }, data: { status: "GAGAL", error: msg.slice(0, 1000), selesaiAt: new Date() } }).catch(() => {});
  }
}
