import { prisma } from "../db";
import { deviceCategory, hashIp } from "./tracking";

const DEDUP_WINDOW_MS = 30 * 60_000; // klik ulang visitor yang sama < 30 menit tidak dihitung
const IP_BURST_LIMIT = 30; // > 30 klik / 10 menit dari IP yang sama dianggap tidak wajar
const IP_BURST_WINDOW_MS = 10 * 60_000;

export interface EventVisitInput {
  eventId: number;
  affiliateId: number;
  visitorId: string;
  utmSource?: string | null;
  referer?: string | null;
  userAgent?: string | null;
  ip?: string | null;
}

/** Catat klik link promosi event; klik ganda / tidak wajar tetap disimpan tapi tidak dihitung. */
export async function recordEventVisit(v: EventVisitInput) {
  const device = deviceCategory(v.userAgent ?? null);
  const ipHash = hashIp(v.ip ?? null);
  const now = Date.now();
  let isCounted = device !== "bot";
  if (isCounted) {
    const recent = await prisma.eventVisit.findFirst({
      where: { visitorId: v.visitorId, eventId: v.eventId, affiliateId: v.affiliateId, createdAt: { gte: new Date(now - DEDUP_WINDOW_MS) } },
      select: { id: true },
    });
    if (recent) isCounted = false;
  }
  if (isCounted && ipHash) {
    const burst = await prisma.eventVisit.count({ where: { ipHash, createdAt: { gte: new Date(now - IP_BURST_WINDOW_MS) } } });
    if (burst >= IP_BURST_LIMIT) isCounted = false;
  }
  return prisma.eventVisit.create({
    data: {
      eventId: v.eventId,
      affiliateId: v.affiliateId,
      visitorId: v.visitorId,
      utmSource: v.utmSource?.trim().slice(0, 100) || null,
      referer: v.referer?.slice(0, 500) ?? null,
      deviceCategory: device,
      ipHash,
      isCounted,
    },
  });
}

export interface EventClickStats {
  total: number; // klik terhitung
  unique: number; // pengunjung unik
  today: number;
  last7: { date: string; label: string; n: number }[]; // 7 hari terakhir (WIB), terlama → terbaru
  sources: { source: string | null; n: number }[]; // per platform (utm_source), terbanyak dulu
  devices: { mobile: number; desktop: number; tablet: number };
  lastAt: Date | null;
}

const wibDate = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Statistik klik link promosi event milik satu member. */
export async function eventClickStats(affiliateId: number, eventId: number): Promise<EventClickStats> {
  // Statistik tidak boleh menjatuhkan halaman event (mis. tabel belum ada / client Prisma lama).
  let rows: { visitorId: string; utmSource: string | null; deviceCategory: string | null; createdAt: Date }[] = [];
  try {
    rows = await prisma.eventVisit.findMany({
      where: { affiliateId, eventId, isCounted: true },
      select: { visitorId: true, utmSource: true, deviceCategory: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
  } catch (e) {
    console.error("[event-click stats]", e);
  }
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() - (6 - i) * 864e5);
    return { date: wibDate(d), label: d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "short" }), n: 0 };
  });
  const byDay = new Map(days.map((d) => [d.date, d]));
  const src = new Map<string | null, number>();
  const devices = { mobile: 0, desktop: 0, tablet: 0 };
  const visitors = new Set<string>();
  const today = wibDate(now);
  let todayN = 0;
  for (const r of rows) {
    visitors.add(r.visitorId);
    const day = wibDate(r.createdAt);
    if (day === today) todayN++;
    const slot = byDay.get(day);
    if (slot) slot.n++;
    const key = r.utmSource || null;
    src.set(key, (src.get(key) ?? 0) + 1);
    if (r.deviceCategory === "mobile" || r.deviceCategory === "desktop" || r.deviceCategory === "tablet") devices[r.deviceCategory]++;
  }
  return {
    total: rows.length,
    unique: visitors.size,
    today: todayN,
    last7: days,
    sources: [...src.entries()].map(([source, n]) => ({ source, n })).sort((a, b) => b.n - a.n),
    devices,
    lastAt: rows[0]?.createdAt ?? null,
  };
}
