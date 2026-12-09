import type { LedgerType, Prisma } from "@prisma/client";
import { sp1, type SP } from "@/components/list";
import { LEDGER_LABEL } from "@/components/f2/helpers";
import { prisma } from "@/lib/db";
import type { Balance } from "@/lib/services/wallet";

/**
 * Agregat saldo per produk (BDK/AJS) untuk SEMUA affiliate (atau subset).
 * Aturan sama persis dengan lib/services/wallet.ts (fold ledger).
 */
export async function balancesByProduct(where: Prisma.WalletLedgerWhereInput = {}): Promise<Map<number, Balance>> {
  const rows = await prisma.walletLedger.groupBy({ by: ["productId", "type", "direction"], where, _sum: { amount: true } });
  const map = new Map<number, Balance>();
  for (const r of rows) {
    const b = map.get(r.productId) ?? { productId: r.productId, credited: 0, available: 0, allocated: 0, spent: 0, reversed: 0 };
    const a = r._sum.amount ?? 0;
    switch (r.type) {
      case "COMMISSION_CREDIT": b.credited += a; b.available += a; break;
      case "COMMISSION_REVERSAL": b.reversed += a; b.available -= a; break;
      case "MANUAL_ADJUSTMENT":
        if (r.direction === "CREDIT") { b.credited += a; b.available += a; } else b.available -= a;
        break;
      case "AD_BUDGET_ALLOCATION": b.available -= a; b.allocated += a; break;
      case "AD_SPEND": b.allocated -= a; b.spent += a; break;
      case "AD_BUDGET_RETURN": b.allocated -= a; b.available += a; break;
    }
    map.set(r.productId, b);
  }
  return map;
}

export const emptyBalance = (productId = 0): Balance => ({ productId, credited: 0, available: 0, allocated: 0, spent: 0, reversed: 0 });

export function ledgerWhere(walletId: number, sp: SP): Prisma.WalletLedgerWhereInput {
  const where: Prisma.WalletLedgerWhereInput = { walletId };
  const type = sp1(sp, "type");
  if (type in LEDGER_LABEL) where.type = type as LedgerType;
  const product = parseInt(sp1(sp, "product"), 10);
  if (product) where.productId = product;
  return where;
}
