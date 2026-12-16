import "server-only";
import { prisma } from "../db";
import { bdkConfigured, bdkFunnel, funnelKosong, type BdkFunnelAngka } from "../bdk";
import { normalizeAffiliateCode } from "../affiliate-code";

/**
 * Funnel link member untuk program BDK:
 *   Klik link (KAT SM, referral_visits) → Lihat LP → Klik Daftar → Buka form → Mulai isi (situs BDK, funnel_event)
 *   → Kirim form → Bayar (tabel pendaftaran BDK, kode ref member).
 * Klik & tahap di situs = pengunjung unik; kirim & bayar = jumlah pendaftar.
 * Data tahap disimpan 90 hari di BDK, jadi rentang terpanjang 90 hari.
 */
export const FUNNEL_LANGKAH = [
  { key: "klik", label: "Klik link", hint: "Orang berbeda yang membuka link Anda" },
  { key: "lihat_lp", label: "Lihat landing page", hint: "Halaman bisnisdikorea.com benar-benar terbuka" },
  { key: "klik_daftar", label: "Klik Daftar", hint: "Menekan tombol Daftar di landing page" },
  { key: "buka_form", label: "Buka form", hint: "Halaman form pendaftaran terbuka" },
  { key: "mulai_isi", label: "Mulai isi form", hint: "Mulai mengetik di form" },
  { key: "kirim", label: "Kirim form", hint: "Pendaftaran terkirim" },
  { key: "bayar", label: "Bayar", hint: "Pembayaran lunas / akses aktif" },
] as const;
export type FunnelKey = (typeof FUNNEL_LANGKAH)[number]["key"];
export type FunnelAngka = Record<FunnelKey, number>;

export const FUNNEL_RENTANG = [
  { key: "7", label: "7 hari", days: 7 },
  { key: "30", label: "30 hari", days: 30 },
  { key: "90", label: "90 hari", days: 90 },
] as const;

const WIB = 7 * 3600_000;
/** 00.00 WIB, (days - 1) hari lalu. */
function sejakHari(days: number) {
  const d = new Date(Date.now() + WIB);
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - WIB - (days - 1) * 86400_000);
}

const gabung = (klik: number, b: BdkFunnelAngka | undefined): FunnelAngka => ({ klik, ...(b ?? funnelKosong()) });

/** Funnel satu member untuk 7/30/90 hari. null = member tidak ikut program BDK / BDK belum terhubung. */
export async function memberFunnel(affiliateId: number, code: string | null): Promise<Record<string, FunnelAngka> | null> {
  if (!code || !bdkConfigured()) return null;
  const bdk = await prisma.product.findFirst({ where: { code: "BDK" }, select: { id: true } });
  if (!bdk) return null;
  const ikut = await prisma.affiliateProduct.findFirst({ where: { affiliateId, productId: bdk.id }, select: { id: true } });
  if (!ikut) return null;

  const ranges = FUNNEL_RENTANG.map((r) => ({ key: r.key, from: sejakHari(r.days) }));
  const [visits, map] = await Promise.all([
    prisma.referralVisit.findMany({
      where: { affiliateId, productId: bdk.id, isCounted: true, createdAt: { gte: ranges[ranges.length - 1].from } },
      select: { visitorId: true, createdAt: true },
    }),
    bdkFunnel(ranges, code).catch((e) => { console.error("[funnel member]", e); return new Map<string, Record<string, BdkFunnelAngka>>(); }),
  ]);
  const data = map.get(normalizeAffiliateCode(code));
  return Object.fromEntries(
    ranges.map((r) => {
      const unik = new Set(visits.filter((v) => v.createdAt >= r.from).map((v) => v.visitorId)).size;
      return [r.key, gabung(unik, data?.[r.key])];
    }),
  );
}

export type AdminFunnelRow = { affiliateId: number | null; name: string; code: string } & FunnelAngka;

/** Funnel semua member BDK pada satu periode (halaman admin Referral Tracking). */
export async function adminFunnel(from: Date, to: Date): Promise<{ total: FunnelAngka; rows: AdminFunnelRow[] } | null> {
  if (!bdkConfigured()) return null;
  const bdk = await prisma.product.findFirst({ where: { code: "BDK" }, select: { id: true } });
  if (!bdk) return null;
  const [visits, map] = await Promise.all([
    prisma.referralVisit.groupBy({
      by: ["affiliateId", "visitorId"],
      where: { productId: bdk.id, isCounted: true, createdAt: { gte: from, lte: to } },
    }),
    bdkFunnel([{ key: "p", from, to }]).catch((e) => { console.error("[funnel admin]", e); return new Map<string, Record<string, BdkFunnelAngka>>(); }),
  ]);
  const klikPerAff = new Map<number, number>();
  for (const v of visits) klikPerAff.set(v.affiliateId, (klikPerAff.get(v.affiliateId) ?? 0) + 1);

  const codes = [...map.keys()];
  const affs = await prisma.affiliate.findMany({
    where: { OR: [{ id: { in: [...klikPerAff.keys()] } }, { code: { in: codes } }] },
    select: { id: true, name: true, code: true },
  });
  const byCode = new Map(affs.filter((a) => a.code).map((a) => [normalizeAffiliateCode(a.code), a]));

  const rows = new Map<string, AdminFunnelRow>();
  for (const a of affs) {
    if (!klikPerAff.has(a.id)) continue;
    const k = a.code ? normalizeAffiliateCode(a.code) : `#${a.id}`;
    rows.set(k, { affiliateId: a.id, name: a.name, code: a.code ?? "-", ...gabung(klikPerAff.get(a.id) ?? 0, map.get(k)?.p) });
  }
  for (const [k, v] of map) {
    if (rows.has(k)) continue;
    const a = byCode.get(k);
    rows.set(k, { affiliateId: a?.id ?? null, name: a?.name ?? "Kode tidak dikenal", code: k, ...gabung(0, v.p) });
  }
  const list = [...rows.values()].sort((a, b) => b.bayar - a.bayar || b.kirim - a.kirim || b.klik - a.klik || b.lihat_lp - a.lihat_lp);
  const total = list.reduce<FunnelAngka>((t, r) => {
    for (const l of FUNNEL_LANGKAH) t[l.key] += r[l.key];
    return t;
  }, { klik: 0, ...funnelKosong() });
  return { total, rows: list };
}
