import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { registerLead } from "@/lib/services/lead";
import { markOrderPaid, refundOrder } from "@/lib/services/order";
import { notify } from "@/lib/notify";
import { safeEqual } from "@/lib/services/payment";

export const dynamic = "force-dynamic";

const SOURCE = "BDK";

const Envelope = z.object({
  event_id: z.string().min(1).max(120),
  type: z.string().min(1).max(60),
  data: z.record(z.unknown()),
});

const Registration = z.object({
  external_id: z.coerce.string().min(1).max(80),
  name: z.string().min(1).max(150),
  whatsapp: z.coerce.string().min(6).max(25),
  email: z.string().max(191).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  ref: z.string().max(20).optional().nullable(),
  vid: z.string().max(64).optional().nullable(),
  product_code: z.string().max(20).optional().nullable(),
  gross_amount: z.coerce.number().int().nonnegative().optional().nullable(),
  discount: z.coerce.number().int().nonnegative().optional().nullable(),
});

const Paid = z.object({
  external_id: z.coerce.string().min(1).max(80),
  amount: z.coerce.number().int().positive(),
  method: z.string().max(40).optional().nullable(),
});

const Refunded = z.object({
  external_id: z.coerce.string().min(1).max(80),
  reason: z.string().max(400).optional().nullable(),
});

function verifySignature(raw: string, header: string | null) {
  const secret = process.env.BDK_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(raw, "utf8").digest("hex");
  return safeEqual(header.trim(), expected);
}

/**
 * Webhook integrasi sistem BDK (bisnisdikorea.com).
 * Header: X-KATSM-Signature: sha256=<HMAC-SHA256(raw body, BDK_WEBHOOK_SECRET) hex>
 * Body  : { event_id, type, data }
 * Lihat docs/INTEGRASI-BDK.md.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("x-katsm-signature"))) {
    return NextResponse.json({ error: "Signature tidak valid" }, { status: 401 });
  }

  let env: z.infer<typeof Envelope>;
  try {
    env = Envelope.parse(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  // Idempotensi: event yang sama hanya diproses sekali. Event FAILED boleh dikirim ulang.
  const existing = await prisma.webhookEvent.findUnique({ where: { source_eventId: { source: SOURCE, eventId: env.event_id } } });
  if (existing && existing.status !== "FAILED") {
    return NextResponse.json({ received: true, duplicate: true, status: existing.status });
  }
  const event = existing
    ? await prisma.webhookEvent.update({ where: { id: existing.id }, data: { status: "RECEIVED", error: null, payload: env as object } })
    : await prisma.webhookEvent.create({ data: { source: SOURCE, eventId: env.event_id, eventType: env.type, payload: env as object } }).catch(() => null);
  if (!event) return NextResponse.json({ received: true, duplicate: true });

  try {
    const result = await handle(env);
    await prisma.webhookEvent.update({
      where: { id: event.id },
      data: { status: result.ignored ? "IGNORED" : "PROCESSED", processedAt: new Date(), error: result.ignored ? result.note ?? null : null },
    });
    return NextResponse.json({ received: true, ...result });
  } catch (e) {
    const msg = e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : String(e instanceof Error ? e.message : e);
    await prisma.webhookEvent.update({ where: { id: event.id }, data: { status: "FAILED", error: msg } });
    console.error("[webhook:bdk]", env.type, msg);
    const status = e instanceof z.ZodError ? 422 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

async function handle(env: z.infer<typeof Envelope>): Promise<{ ignored?: boolean; note?: string; [k: string]: unknown }> {
  switch (env.type) {
    case "registration.created": {
      const d = Registration.parse(env.data);
      const product = await prisma.product.findUnique({ where: { code: (d.product_code || "BDK").toUpperCase() } });
      if (!product) throw new Error(`Produk ${d.product_code || "BDK"} tidak ditemukan`);
      const { lead, order, isNew } = await registerLead({
        productId: product.id,
        name: d.name,
        whatsapp: d.whatsapp,
        email: d.email,
        city: d.city,
        visitorId: d.vid,
        referralCode: d.ref,
        source: "BDK_WEBHOOK",
        externalRef: d.external_id,
        createOrder: true,
        grossAmount: d.gross_amount ?? undefined,
        discount: d.discount ?? 0,
        // Komisi BDK milik affiliate pemilik link yang dipakai mengisi form daftar.
        attributionMode: "REGISTRATION_LINK",
      });
      return { leadId: lead.id, orderNo: order?.orderNo ?? null, isNew, affiliateId: order?.affiliateId ?? lead.affiliateId };
    }

    case "payment.paid": {
      const d = Paid.parse(env.data);
      return prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { externalRef: d.external_id } });
        if (!order) throw new Error(`Order dengan external_id ${d.external_id} belum ada (kirim registration.created terlebih dahulu)`);
        if (order.status === "PAID") return { ignored: true, note: "Order sudah lunas", orderNo: order.orderNo };
        if (d.amount < order.totalAmount) throw new Error(`Nominal ${d.amount} kurang dari total order ${order.totalAmount}`);
        await tx.payment.create({
          data: {
            orderId: order.id,
            method: "GATEWAY",
            amount: d.amount,
            status: "PAID",
            gatewayName: "bdk",
            gatewayRef: `bdk:${env.event_id}`,
            gatewayPayload: env.data as object,
            verifiedByName: "sistem:BDK",
            verifiedAt: new Date(),
          },
        });
        await markOrderPaid(tx, order.id, null);
        await notify("PAYMENT_IN", "Pembayaran BDK masuk", `${order.customerName} melunasi ${order.orderNo} (Rp${d.amount.toLocaleString("id-ID")}) via sistem BDK.`, `/admin/sales/${order.id}`, tx);
        return { orderNo: order.orderNo, status: "PAID" };
      }, { timeout: 20_000 });
    }

    case "payment.refunded": {
      const d = Refunded.parse(env.data);
      return prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { externalRef: d.external_id } });
        if (!order) throw new Error(`Order dengan external_id ${d.external_id} tidak ditemukan`);
        if (order.status === "REFUNDED") return { ignored: true, note: "Order sudah di-refund", orderNo: order.orderNo };
        await refundOrder(tx, order.id, d.reason || "Refund dari sistem BDK", null);
        return { orderNo: order.orderNo, status: "REFUNDED" };
      }, { timeout: 20_000 });
    }

    default:
      return { ignored: true, note: `Tipe event ${env.type} tidak dikenali` };
  }
}
