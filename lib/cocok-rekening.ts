import type { BankAccount } from "./bank";

/**
 * Mencocokkan rekening tujuan di bukti transfer dengan rekening di Pengaturan.
 * Banyak bank menyensor nomor tujuan ("******9292", "123****789"). Aturannya:
 *  - nomor lengkap: harus persis sama;
 *  - nomor tersensor: digit yang terlihat (minimal 3) harus pas di posisinya DAN nama penerima harus cocok.
 */
export type TujuanTerbaca = { rekening: string | null; nama: string | null };

const digits = (s: string) => s.replace(/\D/g, "");
const GELAR = new Set(["BPK", "BAPAK", "IBU", "SDR", "SDRI", "SAUDARA", "SAUDARI", "MR", "MRS", "MS"]);
const kata = (s: string) => s.toUpperCase().replace(/[•●∗]/g, "*").replace(/[^A-Z*]+/g, " ").trim().split(" ").filter((k) => k && !GELAR.has(k));

/** Nama boleh tersensor ("MUR***** AN**"): tiap kata di bukti harus pas dengan satu kata di nama rekening. */
export function namaCocok(terbaca: string | null, pemilik: string): boolean {
  const a = kata(terbaca ?? "");
  const sisa = kata(pemilik);
  const perlu = Math.min(2, sisa.length);
  if (!perlu || a.length < perlu) return false;
  for (const k of a) {
    const awal = k.split("*")[0];
    const i = sisa.findIndex((p) => (k.includes("*") ? awal.length >= 1 && p.startsWith(awal) : p === k));
    if (i < 0) return false;
    sisa.splice(i, 1);
  }
  return true;
}

export function rekeningCocok(t: TujuanTerbaca, accounts: BankAccount[]): boolean {
  // Huruf selain x (nama bank yang ikut terbaca) dibuang; x, titik tebal, dan # dianggap tanda sensor.
  const teks = (t.rekening ?? "").replace(/[a-wyz]/gi, "").replace(/[x•●∗#]/gi, "*").replace(/[^\d*]/g, "");
  const terlihat = digits(teks);
  if (!terlihat) return false;
  return accounts.some((acc) => {
    const nomor = digits(acc.number);
    if (nomor.length < 6) return false;
    if (terlihat === nomor) return true;
    if (terlihat.length < 3 || terlihat.length >= nomor.length || !namaCocok(t.nama, acc.holder)) return false;
    // Tanpa tanda bintang tetapi lebih pendek: hanya ekor nomornya yang terbaca.
    const awal = teks.includes("*") ? teks.slice(0, teks.indexOf("*")) : "";
    const akhir = teks.includes("*") ? teks.slice(teks.lastIndexOf("*") + 1) : teks;
    return awal.length + akhir.length >= 3 && nomor.startsWith(awal) && nomor.endsWith(akhir);
  });
}
