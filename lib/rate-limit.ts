import { headers } from "next/headers";
import { ipDariHeader } from "./client-ip";

// Rate limit sederhana di memori proses (cukup untuk satu instance pm2).
const hits = new Map<string, number[]>();

/** IP pengunjung (lihat lib/client-ip), "unknown" bila tidak ada. */
export async function clientIp(): Promise<string> {
  try {
    return ipDariHeader(await headers()) ?? "unknown";
  } catch {
    return "unknown";
  }
}

/** Lempar galat bila `key` melewati `limit` percobaan dalam `windowMs`. */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) throw new Error("Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.");
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
}
