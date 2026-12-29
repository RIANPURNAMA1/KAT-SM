import "server-only";
import { prisma } from "../db";
import { getCurrentAffiliate } from "../affiliate-auth";

/**
 * Panitia event: pengaju (owner, hanya event pengajuan member) dan anggota yang ditambahkan admin pusat atau pengaju.
 * Tabel event_committees dibaca/ditulis dengan SQL langsung supaya tetap jalan walau server dev
 * belum di-restart setelah `prisma generate`.
 */

export const MAX_ANGGOTA = 20;

/** Isian pencarian member: "Nama (KODE)" dari daftar pilihan, atau kodenya saja. */
export const kodeDariPilihan = (isian: string) => (isian.match(/\(([^()]+)\)\s*$/)?.[1] ?? isian).trim().toUpperCase();

/** Akses member login ke event: owner = pengaju yang disetujui, selain itu anggota panitia. Null bila bukan keduanya. */
export async function aksesPanitia(eventId: number) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED" || !eventId) return null;
  const p = await prisma.eventProposal.findFirst({ where: { eventId, status: "APPROVED" }, select: { affiliateId: true } });
  if (p?.affiliateId === aff.id) return { aff, owner: true };
  const rows = await prisma.$queryRaw<{ id: number }[]>`SELECT id FROM event_committees WHERE eventId = ${eventId} AND affiliateId = ${aff.id} LIMIT 1`;
  return rows.length ? { aff, owner: false } : null;
}

export type AnggotaPanitia = { affiliateId: number; name: string; code: string | null };

export async function anggotaPanitia(eventId: number): Promise<AnggotaPanitia[]> {
  return prisma.$queryRaw<AnggotaPanitia[]>`
    SELECT a.id AS affiliateId, a.name, a.code FROM event_committees c
    JOIN affiliates a ON a.id = c.affiliateId WHERE c.eventId = ${eventId} ORDER BY c.createdAt`;
}

/** createdAt diisi dari aplikasi (UTC, sama dengan Prisma) karena dipakai sebagai waktu notifikasi lonceng member. */
export async function tambahAnggota(eventId: number, affiliateId: number) {
  await prisma.$executeRaw`INSERT IGNORE INTO event_committees (eventId, affiliateId, createdAt) VALUES (${eventId}, ${affiliateId}, ${new Date()})`;
}
export async function hapusAnggota(eventId: number, affiliateId: number) {
  await prisma.$executeRaw`DELETE FROM event_committees WHERE eventId = ${eventId} AND affiliateId = ${affiliateId}`;
}

/** Event tempat member ini menjadi anggota panitia (bukan pengaju); event yang dibatalkan tidak ikut. */
export async function eventDibantu(affiliateId: number) {
  return prisma.$queryRaw<{ id: number; name: string; startAt: Date; location: string | null }[]>`
    SELECT e.id, e.name, e.startAt, e.location FROM event_committees c
    JOIN events e ON e.id = c.eventId
    WHERE c.affiliateId = ${affiliateId} AND e.status <> 'CANCELLED' ORDER BY e.startAt DESC LIMIT 20`;
}
