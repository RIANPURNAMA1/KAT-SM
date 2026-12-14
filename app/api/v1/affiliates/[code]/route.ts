import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { normalizeAffiliateCode } from "@/lib/affiliate-code";

export const dynamic = "force-dynamic";

/** Info publik minimal affiliate (nama & kode) agar form pendaftar eksternal bisa menampilkan "direkomendasikan oleh". */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const c = normalizeAffiliateCode(code);
  if (!/^[A-Z0-9]{1,20}$/.test(c)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const aff = await prisma.affiliate.findFirst({ where: { code: c, status: "APPROVED" }, select: { name: true, code: true } });
  if (!aff) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(aff, { headers: { "Cache-Control": "no-store" } });
}
