import "server-only";
import { prisma } from "@/lib/db";

/**
 * Kode unik pembayaran: angka kecil (mis. 2 digit, Rp1–Rp99) yang DITAMBAHKAN ke nominal transfer manual
 * agar admin mudah mencocokkan transfer dengan invoice. Total order, omzet, dan komisi tetap memakai totalAmount.
 * Pengaturan: Admin → Pengaturan → Umum (payment_unique_code_enabled, payment_unique_code_digits).
 */
export async function kodeUnikConfig() {
  const rows = await prisma.setting.findMany({ where: { key: { in: ["payment_unique_code_enabled", "payment_unique_code_digits"] } } });
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const digits = s.payment_unique_code_digits === "3" ? 3 : s.payment_unique_code_digits === "1" ? 1 : 2;
  return { enabled: s.payment_unique_code_enabled === "1", digits };
}

/** Nominal yang harus ditransfer manual = total + kode unik. */
export const nominalTransfer = (o: { totalAmount: number; kodeUnik: number }) => o.totalAmount + (o.kodeUnik || 0);

/** Kode yang sedang dipakai invoice aktif lain dengan total yang sama. */
async function kodeDipakai(totalAmount: number, kecualiId = 0): Promise<Set<number>> {
  const rows = await prisma.order.findMany({
    where: { id: { not: kecualiId }, totalAmount, kodeUnik: { gt: 0 }, status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] } },
    select: { kodeUnik: true },
  });
  return new Set(rows.map((x) => x.kodeUnik));
}

function acakKode(max: number, dipakai: Set<number>): number {
  const bebas = Array.from({ length: max }, (_, i) => i + 1).filter((k) => !dipakai.has(k));
  return bebas.length ? bebas[Math.floor(Math.random() * bebas.length)] : Math.floor(Math.random() * max) + 1;
}

/** Kode untuk ditampilkan di halaman daftar, sebelum invoice dibuat. 0 = fitur mati. */
export async function usulanKodeUnik(totalAmount: number): Promise<number> {
  if (totalAmount <= 0) return 0;
  const cfg = await kodeUnikConfig();
  return cfg.enabled ? acakKode(10 ** cfg.digits - 1, await kodeDipakai(totalAmount)) : 0;
}

/**
 * Pastikan invoice yang masih menunggu pembayaran punya kode unik (dibuat sekali, tidak berubah).
 * Kode dipilih acak dan dihindari bentrok dengan invoice aktif lain yang totalnya sama.
 */
export async function pastikanKodeUnik(orderId: number, usulan = 0): Promise<number> {
  const o = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, kodeUnik: true, totalAmount: true, status: true } });
  if (!o) return 0;
  if (o.kodeUnik > 0) return o.kodeUnik;
  if (o.status !== "PENDING_PAYMENT" || o.totalAmount <= 0) return 0;
  const cfg = await kodeUnikConfig();
  if (!cfg.enabled) return 0;
  const max = 10 ** cfg.digits - 1;
  const dipakai = await kodeDipakai(o.totalAmount, o.id);
  // Pakai kode yang sudah dilihat pembeli di halaman daftar, selama masih sah dan belum dipakai.
  const kode = Number.isInteger(usulan) && usulan >= 1 && usulan <= max && !dipakai.has(usulan) ? usulan : acakKode(max, dipakai);
  // Bersyarat kodeUnik = 0: dua tab yang membuka invoice bersamaan tidak saling menimpa.
  await prisma.order.updateMany({ where: { id: o.id, kodeUnik: 0 }, data: { kodeUnik: kode } });
  return (await prisma.order.findUnique({ where: { id: o.id }, select: { kodeUnik: true } }))?.kodeUnik ?? kode;
}
