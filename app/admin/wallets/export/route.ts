import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { xlsxResponse } from "@/lib/export";
import { routeGuard } from "@/components/f2/guard";
import { spFromUrl } from "@/components/f2/helpers";
import { sp1 } from "@/components/list";
import { balancesByProduct, emptyBalance } from "../balance";

/** WAL-010: laporan saldo per affiliate per sumber produk. */
export async function GET(req: Request) {
  const { admin, res } = await routeGuard("wallet", "export");
  if (res) return res;
  const q = sp1(spFromUrl(req.url), "q");
  const [products, wallets] = await Promise.all([
    prisma.product.findMany({ orderBy: { code: "asc" } }),
    prisma.wallet.findMany({
      where: q ? { affiliate: { OR: [{ name: { contains: q } }, { code: { contains: q } }] } } : {},
      include: { affiliate: true }, orderBy: { affiliate: { name: "asc" } },
    }),
  ]);
  const rows = [];
  for (const w of wallets) {
    const m = await balancesByProduct({ walletId: w.id });
    for (const p of products) rows.push({ w, p, b: m.get(p.id) ?? emptyBalance(p.id) });
  }
  await audit(admin, "EXPORT", "wallet", null, null, { count: rows.length });
  return xlsxResponse(`saldo-iklan-${new Date().toISOString().slice(0, 10)}`, "Saldo Iklan", [
    { header: "Affiliate", value: (r) => r.w.affiliate.name, width: 24 },
    { header: "Kode", value: (r) => r.w.affiliate.code },
    { header: "Status", value: (r) => r.w.affiliate.status },
    { header: "Sumber", value: (r) => r.p.code },
    { header: "Total Kredit", value: (r) => r.b.credited },
    { header: "Dibalik", value: (r) => r.b.reversed },
    { header: "Tersedia", value: (r) => r.b.available },
    { header: "Dialokasikan", value: (r) => r.b.allocated },
    { header: "Terpakai", value: (r) => r.b.spent },
  ], rows);
}
