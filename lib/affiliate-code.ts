/** Jumlah digit angka kode member: DSS00001, DSS00012, ... */
export const AFFILIATE_CODE_DIGITS = 5;

export const formatAffiliateCode = (n: number) => `DSS${String(n).padStart(AFFILIATE_CODE_DIGITS, "0")}`;

/**
 * Kode member resmi: DSS + 5 digit (mis. DSS00012). Kode lama tetap dikenali dan diarahkan ke kode barunya:
 * AFF011 / AFF00011 → DSS00011, DSS013 (3 digit) → DSS00013. Link lama yang sudah tersebar tetap berfungsi.
 */
export function normalizeAffiliateCode(raw: string | null | undefined): string {
  const c = String(raw ?? "").trim().toUpperCase();
  const m = /^(AFF|DSS)(\d+)$/.exec(c);
  return m ? formatAffiliateCode(Number(m[2])) : c;
}
