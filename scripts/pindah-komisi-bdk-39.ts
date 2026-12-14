/**
 * Koreksi satu kali (14-12-2026): pendaftar BDK #39 daftar lewat link DSS013, tapi komisinya
 * masuk ke AFF011 karena aturan first-touch. Komisi dibalik di AFF011 lalu dikreditkan ke DSS013.
 * Idempoten: tidak melakukan apa-apa bila komisi sudah milik DSS013.
 */
import { prisma } from "../lib/db";
import { getBalances, postLedger } from "../lib/services/wallet";
import { audit } from "../lib/audit";

const EXTERNAL_REF = "BDK-39";
const KODE_TUJUAN = "DSS013";

async function main() {
  const order = await prisma.order.findUniqueOrThrow({ where: { externalRef: EXTERNAL_REF }, include: { commission: true, affiliate: true } });
  const c = order.commission;
  if (!c || c.status !== "CREDITED") throw new Error("Komisi order tidak ditemukan / tidak aktif.");
  const tujuan = await prisma.affiliate.findUniqueOrThrow({ where: { code: KODE_TUJUAN } });
  if (c.affiliateId === tujuan.id) return console.log("Sudah milik", KODE_TUJUAN, "— tidak ada perubahan.");

  const asal = order.affiliate!;
  const saldoAsal = (await getBalances(asal.id)).get(c.productId)?.available ?? 0;
  if (saldoAsal < c.amount) throw new Error(`Saldo tersedia ${asal.code} (${saldoAsal}) kurang dari komisi ${c.amount} — sudah terpakai iklan.`);

  const visit = await prisma.referralVisit.findFirst({ where: { affiliateId: tujuan.id, productId: c.productId, visitorId: (await prisma.lead.findUniqueOrThrow({ where: { id: order.leadId! } })).visitorId ?? "-" }, orderBy: { createdAt: "desc" } });
  const actor = { id: 0, name: "SYSTEM (koreksi atribusi)" };
  const alasan = `Koreksi atribusi: order ${order.orderNo} daftar lewat link ${tujuan.code}, bukan ${asal.code}`;

  await prisma.$transaction(async (tx) => {
    await postLedger(tx, { affiliateId: asal.id, productId: c.productId, type: "COMMISSION_REVERSAL", amount: c.amount, commissionId: c.id, note: alasan, actor: null });
    await tx.order.update({ where: { id: order.id }, data: { affiliateId: tujuan.id } });
    await tx.lead.update({ where: { id: order.leadId! }, data: { affiliateId: tujuan.id, referralCode: tujuan.code, referralVisitId: visit?.id ?? null, attributionRule: "REGISTRATION_LINK" } });
    const updated = await tx.commission.update({ where: { id: c.id }, data: { affiliateId: tujuan.id, attributionRule: "REGISTRATION_LINK" } });
    await postLedger(tx, { affiliateId: tujuan.id, productId: c.productId, type: "COMMISSION_CREDIT", amount: c.amount, commissionId: c.id, note: `Komisi BDK order ${order.orderNo} (70% x 99.000) — ${alasan}`, actor: null });
    await audit(null, "COMMISSION_REATTRIBUTED", "commission", c.id, c, updated, tx);
  });
  console.log(`Komisi Rp${c.amount} dipindah dari ${asal.code} ke ${tujuan.code}.`, actor.name);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
