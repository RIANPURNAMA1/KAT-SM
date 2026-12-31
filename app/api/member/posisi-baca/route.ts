import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { materiFor } from "@/lib/services/course";

export const dynamic = "force-dynamic";

/**
 * Simpan posisi baca e-book. Body: { m: idMateri, p: halaman, n: jumlah halaman }.
 * Halaman terakhir = buku selesai dibaca (masuk progres SM-Class bila materinya terbit dan dilacak).
 */
export async function POST(req: Request) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") return NextResponse.json({ ok: false }, { status: 401 });
  const b = await req.json().catch(() => null) as { m?: unknown; p?: unknown; n?: unknown } | null;
  const m = Number(b?.m), p = Number(b?.p), n = Number(b?.n);
  if (!Number.isInteger(m) || m <= 0 || !Number.isInteger(n) || n < 1 || n > 5000 || !Number.isInteger(p) || p < 1 || p > n) return NextResponse.json({ ok: false }, { status: 400 });
  // Hanya e-book yang boleh dibaca member ini (terbit, menu terbuka, orientasi selesai).
  const d = await materiFor(aff.id, m);
  if (!d?.isi || d.materi.kind !== "EBOOK") return NextResponse.json({ ok: false }, { status: 404 });
  const affiliateId = aff.id;
  await prisma.readPosition.upsert({ where: { affiliateId_lessonId: { affiliateId, lessonId: m } }, update: { page: p, pages: n }, create: { affiliateId, lessonId: m, page: p, pages: n } });
  const selesai = p >= n && d.dilacak;
  if (selesai && !d.materi.done) {
    await prisma.lessonProgress.upsert({ where: { affiliateId_lessonId: { affiliateId, lessonId: m } }, update: {}, create: { affiliateId, lessonId: m } });
    revalidatePath("/member/sm-class", "layout");
  }
  return NextResponse.json({ ok: true, selesai: selesai || d.materi.done });
}
