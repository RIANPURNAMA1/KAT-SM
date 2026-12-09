import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { xlsxResponse } from "@/lib/export";
import { routeGuard } from "@/components/f2/guard";
import { LEDGER_LABEL, spFromUrl } from "@/components/f2/helpers";
import { ledgerWhere } from "../../balance";

export async function GET(req: Request, { params }: { params: Promise<{ affiliateId: string }> }) {
  const { admin, res } = await routeGuard("wallet", "export");
  if (res) return res;
  const affiliateId = parseInt((await params).affiliateId, 10);
  const wallet = await prisma.wallet.findUnique({ where: { affiliateId }, include: { affiliate: true } });
  if (!wallet) return new Response("Wallet tidak ditemukan", { status: 404 });
  const rows = await prisma.walletLedger.findMany({
    where: ledgerWhere(wallet.id, spFromUrl(req.url)), orderBy: { createdAt: "asc" }, take: 50_000,
    include: { product: true, campaign: true, commission: true },
  });
  await audit(admin, "EXPORT", "wallet", wallet.id, null, { count: rows.length });
  return xlsxResponse(`mutasi-saldo-${wallet.affiliate.code ?? wallet.affiliateId}`, "Mutasi", [
    { header: "Tanggal", value: (r) => r.createdAt, width: 20 },
    { header: "Jenis", value: (r) => LEDGER_LABEL[r.type], width: 22 },
    { header: "Sumber", value: (r) => r.product.code },
    { header: "Arah", value: (r) => r.direction },
    { header: "Nominal", value: (r) => r.amount },
    { header: "Order Komisi", value: (r) => r.commission?.orderId ?? "" },
    { header: "Campaign", value: (r) => r.campaign?.name, width: 24 },
    { header: "Keterangan", value: (r) => r.note, width: 40 },
    { header: "Oleh", value: (r) => r.createdBy },
  ], rows);
}
