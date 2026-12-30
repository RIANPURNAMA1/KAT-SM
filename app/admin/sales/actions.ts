"use server";

import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { fail, type ActionState } from "@/lib/action";
import { cancelOrder, refundOrder } from "@/lib/services/order";
import { recordPaidManually } from "@/lib/services/payment";
import { str, toInt } from "@/lib/utils";

/** SALES-009 */
export async function cancelOrderAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("sales", "update");
    const reason = str(fd.get("reason"));
    if (!reason) throw new Error("Alasan pembatalan wajib diisi.");
    await prisma.$transaction((tx) => cancelOrder(tx, toInt(fd.get("id")), reason, admin));
    return { ok: true, message: "Order dibatalkan." };
  } catch (e) {
    return fail(e);
  }
}

/** SALES-010 — refund + pembalikan komisi. */
export async function refundOrderAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("payment", "approve");
    const reason = str(fd.get("reason"));
    if (!reason) throw new Error("Alasan refund wajib diisi.");
    await prisma.$transaction((tx) => refundOrder(tx, toInt(fd.get("id")), reason, admin), { timeout: 20_000 });
    return { ok: true, message: "Order di-refund. Komisi terkait (jika ada) telah dibalik, dan peserta dari tiketnya dibatalkan." };
  } catch (e) {
    return fail(e);
  }
}

/** Admin mencatat order lunas (pembayaran diterima di luar sistem). */
export async function markPaidAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("payment", "verify");
    const note = str(fd.get("reason")) || "Dicatat lunas oleh admin";
    await recordPaidManually(toInt(fd.get("id")), note, admin);
    return { ok: true, message: "Order ditandai lunas." };
  } catch (e) {
    return fail(e);
  }
}
