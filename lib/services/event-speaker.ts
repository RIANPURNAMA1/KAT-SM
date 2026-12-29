import "server-only";
import { prisma } from "../db";

/** Daftar pembicara untuk form Pengajuan Event: satu nama per baris, diatur di Admin → Pengajuan Event. */
export const SPEAKER_SETTING = "event_speakers";
export const MAX_SPEAKER = 150;

export const rapikanPembicara = (teks: string) =>
  [...new Set(teks.split(/\r?\n/).map((x) => x.replace(/\s+/g, " ").trim().slice(0, MAX_SPEAKER)).filter(Boolean))].slice(0, 100);

export async function daftarPembicara(): Promise<string[]> {
  return rapikanPembicara((await prisma.setting.findUnique({ where: { key: SPEAKER_SETTING } }))?.value ?? "");
}
