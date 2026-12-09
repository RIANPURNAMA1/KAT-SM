import { LedgerType, Prisma } from "@prisma/client";
import { prisma, type Tx } from "../db";

export interface Balance {
  productId: number;
  credited: number;   // total kredit komisi + penyesuaian (+)
  available: number;  // saldo tersedia
  allocated: number;  // sedang dialokasikan ke campaign (belum terpakai)
  spent: number;      // sudah benar-benar dibelanjakan
  reversed: number;
}

const empty = (productId: number): Balance => ({ productId, credited: 0, available: 0, allocated: 0, spent: 0, reversed: 0 });

type Row = { productId: number; type: LedgerType; direction: string; _sum: { amount: number | null } };

function fold(rows: Row[]): Map<number, Balance> {
  const map = new Map<number, Balance>();
  for (const r of rows) {
    const b = map.get(r.productId) ?? empty(r.productId);
    const a = r._sum.amount ?? 0;
    switch (r.type) {
      case "COMMISSION_CREDIT": b.credited += a; b.available += a; break;
      case "COMMISSION_REVERSAL": b.reversed += a; b.available -= a; break;
      case "MANUAL_ADJUSTMENT":
        if (r.direction === "CREDIT") { b.credited += a; b.available += a; } else { b.available -= a; }
        break;
      case "AD_BUDGET_ALLOCATION": b.available -= a; b.allocated += a; break;
      case "AD_SPEND": b.allocated -= a; b.spent += a; break;
      case "AD_BUDGET_RETURN": b.allocated -= a; b.available += a; break;
    }
    map.set(r.productId, b);
  }
  return map;
}

/** Saldo per produk (BDK/AJS) dihitung dari ledger — sumber kebenaran utama. */
export async function getBalances(affiliateId: number, db: Tx = prisma): Promise<Map<number, Balance>> {
  const wallet = await db.wallet.findUnique({ where: { affiliateId } });
  if (!wallet) return new Map();
  const rows = (await db.walletLedger.groupBy({
    by: ["productId", "type", "direction"],
    where: { walletId: wallet.id },
    _sum: { amount: true },
  })) as unknown as Row[];
  return fold(rows);
}

export function totalOf(map: Map<number, Balance>): Balance {
  const t = empty(0);
  for (const b of map.values()) {
    t.credited += b.credited; t.available += b.available; t.allocated += b.allocated;
    t.spent += b.spent; t.reversed += b.reversed;
  }
  return t;
}

/** Saldo agregat seluruh affiliate (untuk dashboard / laporan). */
export async function getGlobalBalance(): Promise<Balance> {
  const rows = (await prisma.walletLedger.groupBy({
    by: ["productId", "type", "direction"],
    _sum: { amount: true },
  })) as unknown as Row[];
  return totalOf(fold(rows));
}

/** Saldo per affiliate untuk banyak affiliate sekaligus (laporan). */
export async function getBalancesByAffiliate(): Promise<Map<number, Balance>> {
  const rows = await prisma.$queryRaw<{ affiliateId: number; productId: number; type: LedgerType; direction: string; amount: Prisma.Decimal }[]>`
    SELECT w.affiliateId, l.productId, l.type, l.direction, SUM(l.amount) AS amount
    FROM wallet_ledger l JOIN wallets w ON w.id = l.walletId
    GROUP BY w.affiliateId, l.productId, l.type, l.direction`;
  const byAff = new Map<number, Row[]>();
  for (const r of rows) {
    const list = byAff.get(r.affiliateId) ?? [];
    list.push({ productId: r.productId, type: r.type, direction: r.direction, _sum: { amount: Number(r.amount) } });
    byAff.set(r.affiliateId, list);
  }
  const out = new Map<number, Balance>();
  for (const [aff, list] of byAff) out.set(aff, totalOf(fold(list)));
  return out;
}

export async function ensureWallet(tx: Tx, affiliateId: number) {
  return tx.wallet.upsert({ where: { affiliateId }, update: {}, create: { affiliateId } });
}

/** Kunci baris wallet agar mutasi bersamaan tidak membuat saldo minus (SELECT ... FOR UPDATE). */
async function lockWallet(tx: Tx, walletId: number) {
  await tx.$queryRaw`SELECT id FROM wallets WHERE id = ${walletId} FOR UPDATE`;
}

export interface LedgerInput {
  affiliateId: number;
  productId: number;
  type: LedgerType;
  amount: number;
  direction?: "CREDIT" | "DEBIT";
  commissionId?: number;
  campaignId?: number;
  note?: string | null;
  actor?: { id: number; name: string } | null;
}

const DIRECTION: Record<LedgerType, "CREDIT" | "DEBIT"> = {
  COMMISSION_CREDIT: "CREDIT",
  AD_BUDGET_RETURN: "CREDIT",
  AD_BUDGET_ALLOCATION: "DEBIT",
  AD_SPEND: "DEBIT",
  COMMISSION_REVERSAL: "DEBIT",
  MANUAL_ADJUSTMENT: "CREDIT",
};

/** Satu-satunya pintu untuk menulis mutasi saldo. Wajib dipanggil di dalam transaksi. */
export async function postLedger(tx: Tx, input: LedgerInput) {
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error("Nominal mutasi harus bilangan bulat > 0.");
  const wallet = await ensureWallet(tx, input.affiliateId);
  await lockWallet(tx, wallet.id);
  const direction = input.type === "MANUAL_ADJUSTMENT" ? (input.direction ?? "CREDIT") : DIRECTION[input.type];

  if (input.type === "MANUAL_ADJUSTMENT" && !input.note?.trim()) throw new Error("Penyesuaian saldo wajib disertai alasan.");

  const balances = await getBalances(input.affiliateId, tx);
  const bal = balances.get(input.productId) ?? empty(input.productId);

  if ((input.type === "AD_BUDGET_ALLOCATION" || (input.type === "MANUAL_ADJUSTMENT" && direction === "DEBIT")) && bal.available < input.amount) {
    throw new Error(`Saldo tersedia tidak cukup (tersedia ${bal.available.toLocaleString("id-ID")}).`);
  }
  if (input.type === "AD_SPEND" || input.type === "AD_BUDGET_RETURN") {
    if (!input.campaignId) throw new Error("Mutasi iklan harus terhubung ke campaign.");
    const camp = await campaignAllocation(tx, input.campaignId);
    if (camp.outstanding < input.amount) {
      throw new Error(`Dana teralokasi campaign tidak cukup (sisa ${camp.outstanding.toLocaleString("id-ID")}).`);
    }
  }

  return tx.walletLedger.create({
    data: {
      walletId: wallet.id,
      productId: input.productId,
      type: input.type,
      amount: input.amount,
      direction,
      commissionId: input.commissionId,
      campaignId: input.campaignId,
      note: input.note ?? null,
      createdById: input.actor?.id ?? null,
      createdBy: input.actor?.name ?? "SYSTEM",
    },
  });
}

/** Ringkasan dana per campaign: dialokasikan, terpakai, dikembalikan, sisa. */
export async function campaignAllocation(db: Tx, campaignId: number) {
  const rows = await db.walletLedger.groupBy({ by: ["type"], where: { campaignId }, _sum: { amount: true } });
  const get = (t: LedgerType) => rows.find((r) => r.type === t)?._sum.amount ?? 0;
  const allocated = get("AD_BUDGET_ALLOCATION");
  const spent = get("AD_SPEND");
  const returned = get("AD_BUDGET_RETURN");
  return { allocated, spent, returned, outstanding: allocated - spent - returned };
}
