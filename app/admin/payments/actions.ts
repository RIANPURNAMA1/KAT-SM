"use server";

import { requireAction } from "@/lib/auth";
import { fail, type ActionState } from "@/lib/action";
import { reviewManualPayment } from "@/lib/services/payment";
import { str, toInt } from "@/lib/utils";

/** PAY-004: setujui bukti transfer. */
export async function approvePaymentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("payment", "verify");
    await reviewManualPayment(toInt(fd.get("id")), true, null, admin);
    return { ok: true, message: "Pembayaran disetujui." };
  } catch (e) {
    return fail(e);
  }
}

export async function rejectPaymentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("payment", "verify");
    const reason = str(fd.get("reason"));
    if (!reason) throw new Error("Alasan penolakan wajib diisi.");
    await reviewManualPayment(toInt(fd.get("id")), false, reason, admin);
    return { ok: true, message: "Pembayaran ditolak." };
  } catch (e) {
    return fail(e);
  }
}
