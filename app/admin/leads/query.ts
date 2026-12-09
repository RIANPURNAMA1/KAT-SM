import type { Prisma } from "@prisma/client";
import { resolvePeriod, inPeriod } from "@/lib/period";
import { sp1, type SP } from "@/components/list";
import { FOLLOW_UP_LABEL, LEAD_PAY_LABEL } from "@/lib/services/lead";

/** Filter leads dari query string — dipakai daftar & ekspor. */
export function leadWhere(sp: SP) {
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") }, "all");
  const where: Prisma.LeadWhereInput = { createdAt: inPeriod(period) };
  const q = sp1(sp, "q");
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { whatsapp: { contains: q.replace(/\D/g, "") || q } },
      { email: { contains: q } },
      { referralCode: { contains: q } },
    ];
  }
  const product = parseInt(sp1(sp, "product"), 10);
  if (product) where.productId = product;
  const affiliate = sp1(sp, "affiliate");
  if (affiliate === "none") where.affiliateId = null;
  else if (parseInt(affiliate, 10)) where.affiliateId = parseInt(affiliate, 10);
  const fu = sp1(sp, "followUp");
  if (fu in FOLLOW_UP_LABEL) where.followUpStatus = fu as Prisma.LeadWhereInput["followUpStatus"];
  const pay = sp1(sp, "payment");
  if (pay in LEAD_PAY_LABEL) where.paymentStatus = pay as Prisma.LeadWhereInput["paymentStatus"];
  const source = sp1(sp, "source");
  if (source) where.source = source;
  return { where, period };
}
