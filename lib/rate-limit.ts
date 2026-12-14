import { headers } from "next/headers";

// Rate limit sederhana di memori proses (cukup untuk satu instance pm2).
const hits = new Map<string, number[]>();

/** IP pengunjung dari header proxy (Nginx) — "unknown" bila tidak ada. */
export async function clientIp(): Promise<string> {
  try {
    const h = await headers();
    return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "unknown").trim();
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
