/**
 * Kode member: format resmi DSSnnn. Kode lama AFFnnn sudah diganti ke DSSnnn (angka sama),
 * jadi link lama ?ref=AFF011 tetap diarahkan ke member yang sama (DSS011).
 */
export function normalizeAffiliateCode(raw: string | null | undefined): string {
  const c = String(raw ?? "").trim().toUpperCase();
  const legacy = /^AFF(\d+)$/.exec(c);
  return legacy ? `DSS${legacy[1]}` : c;
}
