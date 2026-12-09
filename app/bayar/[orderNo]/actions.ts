"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { fail, type ActionState } from "@/lib/action";
import { saveUpload } from "@/lib/upload";
import { createGatewayInvoice, submitManualProof } from "@/lib/services/payment";
import { str } from "@/lib/utils";

/** PAY-003: unggah bukti transfer dari halaman invoice publik. */
export async function uploadProofAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const orderNo = str(fd.get("orderNo"));
    const senderName = str(fd.get("senderName"));
    const bankName = str(fd.get("bankName"));
    if (!senderName) throw new Error("Nama pengirim wajib diisi.");
    const file = fd.get("proof");
    if (!file || typeof file === "string" || file.size === 0) throw new Error("Silakan pilih file bukti transfer.");
    const order = await prisma.order.findUnique({ where: { orderNo }, select: { status: true, createdAt: true } });
    if (!order) throw new Error("Invoice tidak ditemukan.");
    if (order.status === "PENDING_PAYMENT" && Date.now() > order.createdAt.getTime() + 24 * 3600 * 1000) throw new Error("Batas waktu pembayaran 24 jam telah berakhir.");
    if (order.status !== "PENDING_PAYMENT" && order.status !== "PENDING_VERIFICATION") {
      throw new Error("Invoice ini tidak lagi menunggu pembayaran.");
    }
    if (order.status === "PENDING_VERIFICATION") throw new Error("Bukti pembayaran sudah diterima dan sedang diverifikasi admin.");
    const url = await saveUpload(file, "proofs");
    await submitManualProof(orderNo, url!, senderName.slice(0, 150), bankName.slice(0, 100));
    return { ok: true, message: "Bukti pembayaran diterima dan menunggu verifikasi admin." };
  } catch (e) {
    return fail(e);
  }
}

/** PAY-002: bayar via payment gateway → redirect ke halaman pembayaran gateway. */
export async function payWithGatewayAction(fd: FormData) {
  const orderNo = str(fd.get("orderNo"));
  const order = await prisma.order.findUnique({ where: { orderNo }, select: { status: true } });
  if (!order || order.status !== "PENDING_PAYMENT") redirect(`/bayar/${orderNo}`);
  let url: string | null = null;
  try {
    url = await createGatewayInvoice(orderNo);
  } catch (e) {
    console.error("[gateway]", e);
  }
  redirect(url ?? `/bayar/${orderNo}?gateway_error=1`);
}
