import type { Prisma } from "@prisma/client";
import { sp1, type SP } from "@/components/list";

export function affiliateWhere(sp: SP): Prisma.AffiliateWhereInput {
  const q = sp1(sp, "q");
  const status = sp1(sp, "status");
  const province = sp1(sp, "province");
  const where: Prisma.AffiliateWhereInput = {};
  if (status) where.status = status as Prisma.AffiliateWhereInput["status"];
  if (province) where.province = province;
  if (q) where.OR = [{ name: { contains: q } }, { code: { contains: q } }, { email: { contains: q } }, { whatsapp: { contains: q } }, { city: { contains: q } }];
  return where;
}
