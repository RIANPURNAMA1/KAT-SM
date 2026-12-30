import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";

export const dynamic = "force-dynamic";

const idOk = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

/** Simpan posisi tonton member. Body: { v: idVideoSambutan } atau { m: idMateri }, ditambah s = detik. */
export async function POST(req: Request) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => null) as { v?: unknown; m?: unknown; s?: unknown } | null;
  const s = Number(b?.s);
  if (!b || !Number.isFinite(s) || s < 0 || s > 86_400 || idOk(b.v) === idOk(b.m)) return NextResponse.json({ ok: false }, { status: 400 });
  const seconds = Math.floor(s), affiliateId = aff.id;
  try {
    if (idOk(b.v)) await prisma.videoPosition.upsert({ where: { affiliateId_videoId: { affiliateId, videoId: b.v } }, update: { seconds }, create: { affiliateId, videoId: b.v, seconds } });
    else if (idOk(b.m)) await prisma.videoPosition.upsert({ where: { affiliateId_lessonId: { affiliateId, lessonId: b.m } }, update: { seconds }, create: { affiliateId, lessonId: b.m, seconds } });
  } catch { return NextResponse.json({ ok: false }, { status: 404 }); } // video/materi sudah dihapus
  return NextResponse.json({ ok: true });
}
