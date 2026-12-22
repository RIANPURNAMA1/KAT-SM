import "server-only";
import { prisma } from "../db";
import { getCurrentAffiliate } from "../affiliate-auth";

/**
 * Panitia event pengajuan: pengaju (owner) dan anggota yang ia tambahkan.
 * Tabel event_committees dibaca/ditulis dengan SQL langsung supaya tetap jalan walau server dev
 * belum di-restart setelah `prisma generate`.
 */

export const MAX_ANGGOTA = 20;

/** Akses member login ke event: owner = pengaju yang disetujui, selain itu anggota panitia. Null bila bukan keduanya. */
export async function aksesPanitia(eventId: number) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED" || !eventId) return null;
  const p = await prisma.eventProposal.findFirst({ where: { eventId, status: "APPROVED" }, select: { affiliateId: true } });
  if (!p) return null;
  if (p.affiliateId === aff.id) return { aff, owner: true };
  const rows = await prisma.$queryRaw<{ id: number }[]>`SELECT id FROM event_committees WHERE eventId = ${eventId} AND affiliateId = ${aff.id} LIMIT 1`;
  return rows.length ? { aff, owner: false } : null;
}

export type AnggotaPanitia = { affiliateId: number; name: string; code: string | null };

export async function anggotaPanitia(eventId: number): Promise<AnggotaPanitia[]> {
  return prisma.$queryRaw<AnggotaPanitia[]>`
    SELECT a.id AS affiliateId, a.name, a.code FROM event_committees c
    JOIN affiliates a ON a.id = c.affiliateId WHERE c.eventId = ${eventId} ORDER BY c.createdAt`;
}

export async function tambahAnggota(eventId: number, affiliateId: number) {
  await prisma.$executeRaw`INSERT IGNORE INTO event_committees (eventId, affiliateId) VALUES (${eventId}, ${affiliateId})`;
}
export async function hapusAnggota(eventId: number, affiliateId: number) {
  await prisma.$executeRaw`DELETE FROM event_committees WHERE eventId = ${eventId} AND affiliateId = ${affiliateId}`;
}

/** Event tempat member ini menjadi anggota panitia (bukan pengaju). */
export async function eventDibantu(affiliateId: number) {
  return prisma.$queryRaw<{ id: number; name: string; startAt: Date; location: string | null }[]>`
    SELECT e.id, e.name, e.startAt, e.location FROM event_committees c
    JOIN events e ON e.id = c.eventId
    JOIN event_proposals p ON p.eventId = e.id AND p.status = 'APPROVED'
    WHERE c.affiliateId = ${affiliateId} ORDER BY e.startAt DESC LIMIT 20`;
}
