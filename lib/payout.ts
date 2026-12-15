// Tujuan pencairan klaim saldo (rekening bank / e-wallet). Aman dipakai di client & server.

export const PAYOUT_BANK = [
  "BCA", "BRI", "BNI", "Mandiri", "BSI (Bank Syariah Indonesia)", "BTN", "CIMB Niaga", "Permata", "Danamon", "Maybank Indonesia",
  "OCBC", "Panin", "BTPN / Jenius", "Bank Mega", "Bank Sinarmas", "Bank Muamalat", "BJB", "Bank Jatim", "Bank Jateng", "Bank DKI",
  "Bank Sumut", "Bank Nagari", "Bank Kalbar", "Bank Sulselbar", "Bank BPD Bali", "Bank NTB Syariah", "Bank Aceh Syariah",
  "Bank Jago", "SeaBank", "blu by BCA Digital", "Allo Bank", "Superbank", "Krom Bank", "Bank Neo Commerce", "Line Bank", "Hibank",
];
export const PAYOUT_EWALLET = ["DANA", "OVO", "GoPay", "ShopeePay", "LinkAja", "iSaku", "Sakuku", "Flip"];

export type PayoutType = "BANK" | "EWALLET";
export type Payout = { type: PayoutType; provider: string; account: string; name: string };

export const payoutLabel = (p: { payoutType?: string | null; payoutProvider?: string | null; payoutAccount?: string | null; payoutName?: string | null }) =>
  p.payoutProvider && p.payoutAccount ? `${p.payoutProvider} ${p.payoutAccount}${p.payoutName ? ` a.n. ${p.payoutName}` : ""}` : "";

/** Baca & validasi isian rekening dari form (payoutType, payoutProvider, payoutAccount, payoutName). */
export function readPayout(fd: FormData): Payout {
  const type = String(fd.get("payoutType") ?? "") === "EWALLET" ? "EWALLET" : "BANK";
  const provider = String(fd.get("payoutProvider") ?? "").trim().replace(/\s+/g, " ");
  const account = String(fd.get("payoutAccount") ?? "").replace(/[\s.-]/g, "");
  const name = String(fd.get("payoutName") ?? "").trim().replace(/\s+/g, " ");
  if (provider.length < 2 || provider.length > 60) throw new Error(type === "BANK" ? "Pilih / tulis nama bank." : "Pilih / tulis nama e-wallet.");
  if (!/^\+?\d{5,30}$/.test(account)) throw new Error(type === "BANK" ? "Nomor rekening hanya angka (5–30 digit)." : "Nomor e-wallet hanya angka (5–30 digit).");
  if (name.length < 2 || name.length > 120) throw new Error("Nama pemilik rekening wajib diisi.");
  return { type, provider, account, name };
}
