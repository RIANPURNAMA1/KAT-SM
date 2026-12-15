import crypto from "node:crypto";
import { prisma } from "../db";
import { markOrderPaid } from "./order";
import { audit } from "../audit";
import { notify } from "../notify";

type Actor = { id: number; name: string };

/** PAY-003: pelanggan mengunggah bukti → PENDING_VERIFICATION. */
export async function submitManualProof(orderNo: string, proofUrl: string, senderName: string, bankName: string) {
  const payment = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { orderNo } });
    if (!order) throw new Error("Invoice tidak ditemukan.");
    if (order.status !== "PENDING_PAYMENT" && order.status !== "PENDING_VERIFICATION") {
      throw new Error("Invoice ini tidak lagi menunggu pembayaran.");
    }
    // Bukti lama yang belum diverifikasi digantikan bukti baru.
    await tx.payment.updateMany({
      where: { orderId: order.id, method: "MANUAL", status: { in: ["PENDING", "PENDING_VERIFICATION"] } },
      data: { status: "REJECTED", rejectReason: "Digantikan bukti baru" },
    });
    const payment = await tx.payment.create({
      // Transfer manual: nominal = total + kode unik (bila ada).
      data: { orderId: order.id, method: "MANUAL", amount: order.totalAmount + order.kodeUnik, status: "PENDING_VERIFICATION", proofUrl, senderName, bankName },
    });
    await tx.order.update({ where: { id: order.id }, data: { status: "PENDING_VERIFICATION" } });
    if (order.leadId) await tx.lead.update({ where: { id: order.leadId }, data: { paymentStatus: "PENDING" } });
    await notify("PAYMENT_VERIFY", "Pembayaran perlu diverifikasi", `${order.customerName} mengunggah bukti untuk ${order.orderNo} (Rp${order.totalAmount.toLocaleString("id-ID")}).`, `/admin/payments?status=PENDING_VERIFICATION`, tx);
    return payment;
  });
  void import("../order-notif").then((m) => m.notifyAdminProofUploaded(orderNo)).catch(() => {});
  // Bukti tiket diperiksa AI di latar belakang (hanya bila OPENAI_API_KEY diatur).
  void import("./ai-screening").then((m) => m.screenPayment(payment.id)).catch(() => {});
  return payment;
}

/** PAY-004/007/010: admin menyetujui / menolak bukti transfer. */
export async function reviewManualPayment(paymentId: number, approve: boolean, reason: string | null, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    // updateMany bersyarat = kunci optimistik; mencegah dua admin memproses bukti yang sama.
    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: "PENDING_VERIFICATION" },
      data: approve
        ? { status: "PAID", verifiedById: actor.id, verifiedByName: actor.name, verifiedAt: new Date() }
        : { status: "REJECTED", verifiedById: actor.id, verifiedByName: actor.name, verifiedAt: new Date(), rejectReason: reason },
    });
    if (claimed.count === 0) throw new Error("Pembayaran ini sudah diproses sebelumnya.");
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: true } });

    if (approve) {
      if (payment.amount < payment.order.totalAmount) throw new Error("Nominal pembayaran kurang dari total invoice.");
      await markOrderPaid(tx, payment.orderId, actor);
      await notify("PAYMENT_IN", "Pembayaran masuk", `Pembayaran ${payment.order.orderNo} (Rp${payment.amount.toLocaleString("id-ID")}) telah diverifikasi.`, `/admin/sales/${payment.orderId}`, tx);
    } else {
      await tx.order.update({ where: { id: payment.orderId }, data: { status: "PENDING_PAYMENT" } });
      if (payment.order.leadId) await tx.lead.update({ where: { id: payment.order.leadId }, data: { paymentStatus: "UNPAID" } });
    }
    await audit(actor, approve ? "PAYMENT_VERIFIED" : "PAYMENT_REJECTED", "payment", paymentId, { status: "PENDING_VERIFICATION" }, { status: approve ? "PAID" : "REJECTED", reason }, tx);
    return payment;
  }, { timeout: 20000 });
}

/** Admin mencatat pembayaran manual langsung (mis. tunai / transfer yang sudah dicek di rekening). */
export async function recordPaidManually(orderId: number, note: string, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (order.status === "PAID") throw new Error("Order sudah lunas.");
    await tx.payment.create({
      data: { orderId, method: "MANUAL", amount: order.totalAmount, status: "PAID", senderName: note, verifiedById: actor.id, verifiedByName: actor.name, verifiedAt: new Date() },
    });
    await markOrderPaid(tx, orderId, actor);
    await audit(actor, "PAYMENT_RECORDED", "payment", orderId, null, { note }, tx);
  }, { timeout: 20000 });
}

// ------------------------------------------------------------------
// PAYMENT GATEWAY (adapter). Saat ini: Xendit Invoice & Midtrans Snap.
// ------------------------------------------------------------------

export function gatewayProvider(): "xendit" | "midtrans" | null {
  if (process.env.XENDIT_SECRET_KEY) return "xendit";
  if (process.env.MIDTRANS_SERVER_KEY) return "midtrans";
  return null;
}

/** PAY-002: minta invoice ke gateway, kembalikan URL pembayaran. */
export async function createGatewayInvoice(orderNo: string): Promise<string> {
  const order = await prisma.order.findUniqueOrThrow({ where: { orderNo } });
  const provider = gatewayProvider();
  if (!provider) throw new Error("Payment gateway belum dikonfigurasi.");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100";

  if (provider === "xendit") {
    const res = await fetch("https://api.xendit.co/v2/invoices", {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(process.env.XENDIT_SECRET_KEY + ":").toString("base64"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        external_id: order.orderNo,
        amount: order.totalAmount,
        payer_email: order.customerEmail || undefined,
        description: `Pembayaran ${order.orderNo}`,
        success_redirect_url: `${appUrl}/bayar/${order.orderNo}`,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message || "Gagal membuat invoice Xendit.");
    await prisma.payment.create({
      data: { orderId: order.id, method: "GATEWAY", amount: order.totalAmount, status: "PENDING", gatewayName: "xendit", gatewayRef: data.id, gatewayPayload: data },
    });
    return data.invoice_url as string;
  }

  const base = process.env.MIDTRANS_IS_PRODUCTION === "true" ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
  const res = await fetch(`${base}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(process.env.MIDTRANS_SERVER_KEY + ":").toString("base64"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      transaction_details: { order_id: order.orderNo, gross_amount: order.totalAmount },
      customer_details: { first_name: order.customerName, email: order.customerEmail, phone: order.customerWhatsapp },
      callbacks: { finish: `${appUrl}/bayar/${order.orderNo}` },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error_messages?.[0] || "Gagal membuat transaksi Midtrans.");
  await prisma.payment.create({
    data: { orderId: order.id, method: "GATEWAY", amount: order.totalAmount, status: "PENDING", gatewayName: "midtrans", gatewayRef: `midtrans:${order.orderNo}`, gatewayPayload: data },
  });
  return data.redirect_url as string;
}

export interface GatewayResult {
  orderNo: string;
  eventId: string;
  amount: number;
  status: "PAID" | "FAILED" | "PENDING";
  raw: unknown;
}

/** PAY-006: verifikasi keaslian webhook. Mengembalikan null bila signature tidak valid. */
export function parseGatewayWebhook(provider: string, headers: Headers, body: any): GatewayResult | null {
  if (provider === "xendit") {
    const token = headers.get("x-callback-token") || "";
    const expected = process.env.XENDIT_CALLBACK_TOKEN || "";
    if (!expected || !safeEqual(token, expected)) return null;
    const s = String(body.status || "").toUpperCase();
    return {
      orderNo: body.external_id,
      eventId: `${body.id}:${s}`,
      amount: Number(body.paid_amount ?? body.amount ?? 0),
      status: s === "PAID" || s === "SETTLED" ? "PAID" : s === "EXPIRED" ? "FAILED" : "PENDING",
      raw: body,
    };
  }
  if (provider === "midtrans") {
    const key = process.env.MIDTRANS_SERVER_KEY || "";
    if (!key) return null;
    const sig = crypto.createHash("sha512").update(`${body.order_id}${body.status_code}${body.gross_amount}${key}`).digest("hex");
    if (!safeEqual(sig, String(body.signature_key || ""))) return null;
    const s = String(body.transaction_status);
    const fraud = String(body.fraud_status || "accept");
    return {
      orderNo: body.order_id,
      eventId: `${body.transaction_id}:${s}`,
      amount: Math.round(Number(body.gross_amount)),
      status: (s === "settlement" || (s === "capture" && fraud === "accept")) ? "PAID" : ["deny", "cancel", "expire", "failure"].includes(s) ? "FAILED" : "PENDING",
      raw: body,
    };
  }
  return null;
}

/** PAY-005/007: proses webhook gateway secara idempoten. */
export async function processGatewayResult(provider: string, r: GatewayResult) {
  const existing = await prisma.webhookEvent.findUnique({ where: { source_eventId: { source: provider, eventId: r.eventId } } });
  if (existing && existing.status !== "FAILED") return { duplicate: true }; // event sudah pernah diproses
  if (existing) {
    // Retry dari gateway untuk event yang sebelumnya gagal: proses ulang.
    await prisma.webhookEvent.update({ where: { id: existing.id }, data: { status: "RECEIVED", error: null } });
  } else {
    try {
      await prisma.webhookEvent.create({ data: { source: provider, eventId: r.eventId, eventType: r.status, payload: r.raw as object } });
    } catch {
      return { duplicate: true }; // diterima bersamaan oleh request lain
    }
  }
  try {
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { orderNo: r.orderNo } });
      if (!order) throw new Error(`Order ${r.orderNo} tidak ditemukan`);
      const payment = await tx.payment.findFirst({ where: { orderId: order.id, method: "GATEWAY", gatewayName: provider }, orderBy: { createdAt: "desc" } });
      if (r.status === "PAID") {
        if (r.amount < order.totalAmount) throw new Error(`Nominal ${r.amount} < total ${order.totalAmount}`);
        if (payment) await tx.payment.update({ where: { id: payment.id }, data: { status: "PAID", verifiedAt: new Date(), verifiedByName: `gateway:${provider}`, gatewayPayload: r.raw as object } });
        else await tx.payment.create({ data: { orderId: order.id, method: "GATEWAY", amount: r.amount, status: "PAID", gatewayName: provider, verifiedAt: new Date(), gatewayPayload: r.raw as object } });
        await markOrderPaid(tx, order.id, null);
        await notify("PAYMENT_IN", "Pembayaran masuk", `Pembayaran gateway ${order.orderNo} (Rp${r.amount.toLocaleString("id-ID")}) berhasil.`, `/admin/sales/${order.id}`, tx);
      } else if (r.status === "FAILED" && payment && payment.status === "PENDING") {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
      }
    }, { timeout: 20000 });
    await prisma.webhookEvent.update({ where: { source_eventId: { source: provider, eventId: r.eventId } }, data: { status: "PROCESSED", processedAt: new Date() } });
    return { ok: true };
  } catch (e) {
    await prisma.webhookEvent.update({ where: { source_eventId: { source: provider, eventId: r.eventId } }, data: { status: "FAILED", error: String(e) } });
    throw e;
  }
}

export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}
