import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { xlsxResponse } from "@/lib/export";
import { ORDER_STATUS_LABEL } from "@/lib/services/order";
import { routeGuard } from "@/components/f2/guard";
import { ORDER_TYPE_LABEL, spFromUrl } from "@/components/f2/helpers";
import { orderWhere } from "../query";

export async function GET(req: Request) {
  const { admin, res } = await routeGuard("sales", "export");
  if (res) return res;
  const { where } = orderWhere(spFromUrl(req.url));
  const rows = await prisma.order.findMany({
    where, orderBy: { createdAt: "desc" }, take: 50_000,
    include: { product: true, affiliate: true, ticketType: { include: { event: true } }, commission: true },
  });
  await audit(admin, "EXPORT", "sales", null, null, { count: rows.length });
  return xlsxResponse(`order-${new Date().toISOString().slice(0, 10)}`, "Order", [
    { header: "No. Order", value: (r) => r.orderNo, width: 22 },
    { header: "Jenis", value: (r) => ORDER_TYPE_LABEL[r.type], width: 20 },
    { header: "Status", value: (r) => ORDER_STATUS_LABEL[r.status], width: 18 },
    { header: "Pelanggan", value: (r) => r.customerName, width: 24 },
    { header: "WhatsApp", value: (r) => r.customerWhatsapp, width: 16 },
    { header: "Email", value: (r) => r.customerEmail, width: 24 },
    { header: "Produk / Event", value: (r) => r.product?.code ?? (r.ticketType ? `${r.ticketType.event.name} - ${r.ticketType.name}` : ""), width: 26 },
    { header: "Qty", value: (r) => r.quantity, width: 6 },
    { header: "Bruto", value: (r) => r.grossAmount },
    { header: "Diskon", value: (r) => r.discount },
    { header: "Total", value: (r) => r.totalAmount },
    { header: "Affiliate", value: (r) => r.affiliate?.name, width: 22 },
    { header: "Kode Affiliate", value: (r) => r.affiliate?.code },
    { header: "Komisi", value: (r) => (r.commission?.status === "CREDITED" ? r.commission.amount : 0) },
    { header: "Ref. Eksternal", value: (r) => r.externalRef, width: 18 },
    { header: "Dibuat", value: (r) => r.createdAt, width: 20 },
    { header: "Lunas", value: (r) => r.paidAt, width: 20 },
  ], rows);
}
