"use server";

import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { postLedger } from "@/lib/services/wallet";
import { str, toInt } from "@/lib/utils";

/** WAL-009: penyesuaian saldo manual — wajib alasan, tercatat di ledger & audit log. */
export async function adjustWalletAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("wallet", "update");
    const affiliateId = toInt(fd.get("affiliateId"));
    const productId = toInt(fd.get("productId"));
    const direction = str(fd.get("direction")) === "DEBIT" ? "DEBIT" : "CREDIT";
    const amount = toInt(fd.get("amount"));
    const reason = str(fd.get("reason"));
    if (!affiliateId || !productId) throw new Error("Affiliate dan sumber produk wajib dipilih.");
    if (amount <= 0) throw new Error("Nominal harus lebih dari 0.");
    if (reason.length < 5) throw new Error("Alasan penyesuaian wajib diisi (min. 5 karakter).");
    const affiliate = await prisma.affiliate.findUniqueOrThrow({ where: { id: affiliateId }, select: { name: true } });

    await prisma.$transaction(async (tx) => {
      const entry = await postLedger(tx, {
        affiliateId, productId, type: "MANUAL_ADJUSTMENT", direction, amount, note: reason, actor: admin,
      });
      await audit(admin, "WALLET_ADJUSTED", "wallet", entry.id, null, {
        affiliateId, affiliate: affiliate.name, productId, direction, amount, reason,
      }, tx);
    });
    return { ok: true, message: `Saldo ${direction === "CREDIT" ? "ditambah" : "dikurangi"} Rp${amount.toLocaleString("id-ID")}.` };
  } catch (e) {
    return fail(e);
  }
}
