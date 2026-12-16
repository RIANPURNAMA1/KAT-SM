import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { xlsxResponse } from "@/lib/export";
import { affiliateStats, AFFILIATE_STATUS_LABEL } from "@/lib/services/affiliate";
import { getBalancesByAffiliate } from "@/lib/services/wallet";
import { affiliateWhere } from "../filters";

export async function GET(req: Request) {
  let admin;
  try { admin = await requireAction("affiliate", "export"); } catch (e) { return new Response(String((e as Error).message), { status: 403 }); }
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const rows = await prisma.affiliate.findMany({
    where: affiliateWhere(sp), orderBy: { createdAt: "desc" },
    include: { products: { include: { product: { select: { code: true } } } } },
  });
  const [stats, balances] = await Promise.all([affiliateStats(rows.map((r) => r.id)), getBalancesByAffiliate()]);
  await audit(admin, "EXPORT", "affiliate", null, null, { count: rows.length, filter: sp });
  return xlsxResponse(`affiliate-${new Date().toISOString().slice(0, 10)}`, "Member", [
    { header: "Kode", value: (r) => r.code },
    { header: "Nama", value: (r) => r.name, width: 28 },
    { header: "WhatsApp", value: (r) => r.whatsapp, width: 16 },
    { header: "Email", value: (r) => r.email, width: 28 },
    { header: "Kota", value: (r) => r.city },
    { header: "Provinsi", value: (r) => r.province },
    { header: "Status", value: (r) => AFFILIATE_STATUS_LABEL[r.status] },
    { header: "Produk", value: (r) => r.products.map((p) => p.product.code).join(", ") },
    { header: "Total Klik", value: (r) => stats.get(r.id)?.clicks ?? 0 },
    { header: "Total Leads", value: (r) => stats.get(r.id)?.leads ?? 0 },
    { header: "Total Transaksi", value: (r) => stats.get(r.id)?.paid ?? 0 },
    { header: "Total Komisi", value: (r) => stats.get(r.id)?.commission ?? 0 },
    { header: "Klik Program", value: (r) => stats.get(r.id)?.program.clicks ?? 0 },
    { header: "Klik Event", value: (r) => stats.get(r.id)?.event.clicks ?? 0 },
    { header: "Leads Program", value: (r) => stats.get(r.id)?.program.leads ?? 0 },
    { header: "Leads Event", value: (r) => stats.get(r.id)?.event.leads ?? 0 },
    { header: "Transaksi Program", value: (r) => stats.get(r.id)?.program.paid ?? 0 },
    { header: "Transaksi Event", value: (r) => stats.get(r.id)?.event.paid ?? 0 },
    { header: "Komisi Program", value: (r) => stats.get(r.id)?.program.commission ?? 0 },
    { header: "Komisi Event", value: (r) => stats.get(r.id)?.event.commission ?? 0 },
    { header: "Saldo Iklan Tersedia", value: (r) => balances.get(r.id)?.available ?? 0 },
    { header: "Tanggal Daftar", value: (r) => r.createdAt },
    { header: "Tanggal Bergabung", value: (r) => r.joinedAt },
  ], rows);
}
