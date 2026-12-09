import { NextResponse } from "next/server";
import { parseGatewayWebhook, processGatewayResult } from "@/lib/services/payment";

export const dynamic = "force-dynamic";

/**
 * PAY-005/006/007: webhook payment gateway.
 *  - Xendit   : POST /api/v1/webhooks/payment/xendit   (header x-callback-token)
 *  - Midtrans : POST /api/v1/webhooks/payment/midtrans (signature_key SHA512)
 */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "xendit" && provider !== "midtrans") {
    return NextResponse.json({ error: "Provider tidak dikenal" }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }
  const result = parseGatewayWebhook(provider, req.headers, body);
  if (!result) return NextResponse.json({ error: "Signature tidak valid" }, { status: 401 });
  if (!result.orderNo) return NextResponse.json({ error: "Order tidak disertakan" }, { status: 400 });

  try {
    const r = await processGatewayResult(provider, result);
    return NextResponse.json({ received: true, ...r });
  } catch (e) {
    console.error(`[webhook:${provider}]`, e);
    // 500 agar gateway mengirim ulang; event tercatat FAILED untuk ditinjau.
    return NextResponse.json({ error: "Gagal memproses webhook" }, { status: 500 });
  }
}
