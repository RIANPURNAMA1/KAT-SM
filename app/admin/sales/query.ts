import type { Prisma } from "@prisma/client";
import { resolvePeriod, inPeriod } from "@/lib/period";
import { sp1, type SP } from "@/components/list";
import { ORDER_STATUS_LABEL } from "@/lib/services/order";
import { ORDER_TYPE_LABEL } from "@/components/f2/helpers";

export function orderWhere(sp: SP) {
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") }, "all");
  const where: Prisma.OrderWhereInput = { createdAt: inPeriod(period) };
  const q = sp1(sp, "q");
  if (q) {
    where.OR = [
      { orderNo: { contains: q } },
      { customerName: { contains: q } },
      { customerWhatsapp: { contains: q.replace(/\D/g, "") || q } },
      { customerEmail: { contains: q } },
      { externalRef: { contains: q } },
    ];
  }
  const type = sp1(sp, "type");
  if (type in ORDER_TYPE_LABEL) where.type = type as Prisma.OrderWhereInput["type"];
  const status = sp1(sp, "status");
  if (status in ORDER_STATUS_LABEL) where.status = status as Prisma.OrderWhereInput["status"];
  const product = parseInt(sp1(sp, "product"), 10);
  if (product) where.productId = product;
  const affiliate = sp1(sp, "affiliate");
  if (affiliate === "none") where.affiliateId = null;
  else if (parseInt(affiliate, 10)) where.affiliateId = parseInt(affiliate, 10);
  return { where, period };
}
