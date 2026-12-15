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

/**
 * Pastikan invoice yang masih menunggu pembayaran punya kode unik (dibuat sekali, tidak berubah).
 * Kode dipilih acak dan dihindari bentrok dengan invoice aktif lain yang totalnya sama.
 */
export async function pastikanKodeUnik(orderId: number): Promise<number> {
  const o = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, kodeUnik: true, totalAmount: true, status: true } });
  if (!o) return 0;
  if (o.kodeUnik > 0) return o.kodeUnik;
  if (o.status !== "PENDING_PAYMENT" || o.totalAmount <= 0) return 0;
  const cfg = await kodeUnikConfig();
  if (!cfg.enabled) return 0;
  const max = 10 ** cfg.digits - 1;
  const dipakai = new Set(
    (await prisma.order.findMany({
      where: { id: { not: o.id }, totalAmount: o.totalAmount, kodeUnik: { gt: 0 }, status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] } },
      select: { kodeUnik: true },
    })).map((x) => x.kodeUnik),
  );
  const bebas = Array.from({ length: max }, (_, i) => i + 1).filter((k) => !dipakai.has(k));
  const kode = bebas.length ? bebas[Math.floor(Math.random() * bebas.length)] : Math.floor(Math.random() * max) + 1;
  // Bersyarat kodeUnik = 0: dua tab yang membuka invoice bersamaan tidak saling menimpa.
  await prisma.order.updateMany({ where: { id: o.id, kodeUnik: 0 }, data: { kodeUnik: kode } });
  return (await prisma.order.findUnique({ where: { id: o.id }, select: { kodeUnik: true } }))?.kodeUnik ?? kode;
}
