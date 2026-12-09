import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { xlsxResponse } from "@/lib/export";
import { routeGuard } from "@/components/f2/guard";
import { spFromUrl } from "@/components/f2/helpers";
import { commissionWhere } from "../query";

export async function GET(req: Request) {
  const { admin, res } = await routeGuard("commission", "export");
  if (res) return res;
  const { where } = commissionWhere(spFromUrl(req.url));
  const rows = await prisma.commission.findMany({
    where, orderBy: { createdAt: "desc" }, take: 50_000,
    include: { order: true, affiliate: true, product: true },
  });
  await audit(admin, "EXPORT", "commission", null, null, { count: rows.length });
  return xlsxResponse(`komisi-${new Date().toISOString().slice(0, 10)}`, "Komisi", [
    { header: "ID", value: (r) => r.id, width: 8 },
    { header: "No. Order", value: (r) => r.order.orderNo, width: 22 },
    { header: "Pelanggan", value: (r) => r.order.customerName, width: 24 },
    { header: "Affiliate", value: (r) => r.affiliate.name, width: 22 },
    { header: "Kode Affiliate", value: (r) => r.affiliate.code },
    { header: "Produk", value: (r) => r.product.code },
    { header: "Dasar", value: (r) => (r.baseType === "GROSS" ? "Bruto" : "Neto") },
    { header: "Nilai Dasar", value: (r) => r.baseAmount },
    { header: "Persen", value: (r) => Number(r.percent) },
    { header: "Komisi", value: (r) => r.amount },
    { header: "Aturan Atribusi", value: (r) => r.attributionRule, width: 22 },
    { header: "Status", value: (r) => (r.status === "CREDITED" ? "Dikreditkan" : "Dibalik") },
    { header: "Dihitung", value: (r) => r.createdAt, width: 20 },
    { header: "Dibalik", value: (r) => r.reversedAt, width: 20 },
    { header: "Alasan Pembalikan", value: (r) => r.reversalReason, width: 30 },
  ], rows);
}
