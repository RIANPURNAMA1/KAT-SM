import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { registerLead } from "@/lib/services/lead";
import { VISITOR_COOKIE } from "@/lib/services/tracking";

export const dynamic = "force-dynamic";

/**
 * API publik pendaftaran leads untuk landing page eksternal.
 * POST /api/v1/leads  { product_code, name, whatsapp, email?, city?, ref?, vid?, website? (honeypot) }
 * CORS: origin yang diizinkan diatur lewat env LEADS_API_ALLOWED_ORIGINS (dipisah koma, "*" = semua).
 */
const Body = z.object({
  product_code: z.string().min(1).max(20),
  name: z.string().trim().min(2).max(150),
  whatsapp: z.coerce.string().min(6).max(25),
  email: z.string().trim().email().max(191).optional().or(z.literal("")).nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  ref: z.string().trim().max(20).optional().nullable(),
  vid: z.string().trim().max(64).optional().nullable(),
  website: z.string().optional().nullable(), // honeypot — harus kosong
});

function allowedOrigin(origin: string | null) {
  const list = (process.env.LEADS_API_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin) return null;
  if (list.includes("*")) return origin;
  return list.includes(origin) ? origin : null;
}

function cors(res: NextResponse, origin: string | null) {
  const o = allowedOrigin(origin);
  if (o) {
    res.headers.set("Access-Control-Allow-Origin", o);
    res.headers.set("Vary", "Origin");
    res.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.headers.set("Access-Control-Allow-Headers", "Content-Type");
    res.headers.set("Access-Control-Max-Age", "86400");
  }
  return res;
}

export async function OPTIONS(req: Request) {
  return cors(new NextResponse(null, { status: 204 }), req.headers.get("origin"));
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  let input: z.infer<typeof Body>;
  try {
    const ct = req.headers.get("content-type") || "";
    const raw = ct.includes("application/json") ? await req.json() : Object.fromEntries((await req.formData()).entries());
    input = Body.parse(raw);
  } catch (e) {
    const msg = e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : "Payload tidak valid";
    return cors(NextResponse.json({ ok: false, error: msg }, { status: 422 }), origin);
  }

  // Honeypot terisi → bot. Balas sukses palsu agar bot tidak belajar.
  if (input.website) return cors(NextResponse.json({ ok: true }), origin);

  const product = await prisma.product.findUnique({ where: { code: input.product_code.toUpperCase() } });
  if (!product || product.status !== "ACTIVE") {
    return cors(NextResponse.json({ ok: false, error: "Produk tidak tersedia" }, { status: 404 }), origin);
  }

  // Visitor ID dari body (LP eksternal) atau cookie (LP di domain yang sama).
  const cookieVid = req.headers.get("cookie")?.match(new RegExp(`${VISITOR_COOKIE}=([^;]+)`))?.[1] ?? null;

  try {
    const { lead, order } = await registerLead({
      productId: product.id,
      name: input.name,
      whatsapp: input.whatsapp,
      email: input.email || null,
      city: input.city || null,
      visitorId: input.vid || cookieVid,
      referralCode: input.ref || null,
      source: "LANDING_PAGE",
      createOrder: true,
    });
    const base = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    return cors(
      NextResponse.json({
        ok: true,
        lead_id: lead.id,
        order_no: order?.orderNo ?? null,
        amount: order?.totalAmount ?? null,
        invoice_url: order ? `${base}/bayar/${order.orderNo}` : null,
      }),
      origin,
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Gagal menyimpan pendaftaran";
    return cors(NextResponse.json({ ok: false, error: msg }, { status: 400 }), origin);
  }
}
