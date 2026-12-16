// Stok tiket "tanpa batas": dipakai bila kapasitas event 0 (tidak dibatasi).
// Disimpan sebagai angka besar supaya semua perhitungan stok tetap jalan seperti biasa.
export const UNLIMITED_STOCK = 1_000_000;
/** Ambang aman: stok sebesar ini dianggap tanpa batas (sisa setelah terjual tetap terbaca tanpa batas). */
export const isUnlimitedStock = (n: number) => n >= UNLIMITED_STOCK / 2;
/** Label stok untuk tampilan: "Tanpa batas" atau angka berformat. */
export const stokLabel = (n: number) => (isUnlimitedStock(n) ? "Tanpa batas" : new Intl.NumberFormat("id-ID").format(n));
