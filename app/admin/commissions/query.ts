import type { Prisma } from "@prisma/client";
import { resolvePeriod, inPeriod } from "@/lib/period";
import { sp1, type SP } from "@/components/list";

export function commissionWhere(sp: SP) {
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") }, "all");
  const where: Prisma.CommissionWhereInput = { createdAt: inPeriod(period) };
  const q = sp1(sp, "q");
  if (q) {
    where.OR = [
      { order: { orderNo: { contains: q } } },
      { order: { customerName: { contains: q } } },
      { affiliate: { name: { contains: q } } },
      { affiliate: { code: { contains: q } } },
    ];
  }
  const aff = parseInt(sp1(sp, "affiliate"), 10);
  if (aff) where.affiliateId = aff;
  const product = parseInt(sp1(sp, "product"), 10);
  if (product) where.productId = product;
  const status = sp1(sp, "status");
  if (status === "CREDITED" || status === "REVERSED") where.status = status;
  return { where, period };
}
