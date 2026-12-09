import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { xlsxResponse } from "@/lib/export";
import { FOLLOW_UP_LABEL, LEAD_PAY_LABEL } from "@/lib/services/lead";
import { routeGuard } from "@/components/f2/guard";
import { spFromUrl } from "@/components/f2/helpers";
import { leadWhere } from "../query";

/** LEAD-009 */
export async function GET(req: Request) {
  const { admin, res } = await routeGuard("lead", "export");
  if (res) return res;
  const { where } = leadWhere(spFromUrl(req.url));
  const rows = await prisma.lead.findMany({
    where, orderBy: { createdAt: "desc" }, take: 50_000,
    include: { product: true, affiliate: true },
  });
  await audit(admin, "EXPORT", "lead", null, null, { count: rows.length });
  return xlsxResponse(`leads-${new Date().toISOString().slice(0, 10)}`, "Leads", [
    { header: "ID", value: (r) => r.id, width: 8 },
    { header: "Nama", value: (r) => r.name, width: 26 },
    { header: "WhatsApp", value: (r) => r.whatsapp, width: 16 },
    { header: "Email", value: (r) => r.email, width: 26 },
    { header: "Kota", value: (r) => r.city },
    { header: "Produk", value: (r) => r.product.code },
    { header: "Affiliate", value: (r) => r.affiliate?.name, width: 22 },
    { header: "Kode Affiliate", value: (r) => r.affiliate?.code ?? r.referralCode },
    { header: "Aturan Atribusi", value: (r) => r.attributionRule, width: 22 },
    { header: "Sumber", value: (r) => r.source },
    { header: "Status Follow-up", value: (r) => FOLLOW_UP_LABEL[r.followUpStatus], width: 18 },
    { header: "Status Bayar", value: (r) => LEAD_PAY_LABEL[r.paymentStatus] },
    { header: "Tanggal Daftar", value: (r) => r.createdAt, width: 20 },
    { header: "Catatan", value: (r) => r.notes, width: 30 },
  ], rows);
}
