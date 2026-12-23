/**
 * Antrean kirim WhatsApp: semua pesan otomatis keluar satu per satu dengan jeda acak,
 * supaya lonjakan pendaftar tidak terlihat seperti spam (mengurangi risiko nomor diblokir).
 * Antrean disimpan di memori: pesan yang belum terkirim hilang bila server di-restart.
 */

export type Jeda = { min: number; max: number }; // detik

export const JEDA_BAWAAN: Jeda = { min: 10, max: 25 };

export function rapikanJeda(min: unknown, max: unknown): Jeda {
  const angka = (v: unknown, bawaan: number) => {
    const n = Math.floor(Number(v));
    return v === undefined || v === null || v === "" || !Number.isFinite(n) ? bawaan : Math.min(300, Math.max(1, n));
  };
  const a = angka(min, JEDA_BAWAAN.min);
  return { min: a, max: Math.max(a, angka(max, JEDA_BAWAAN.max)) };
}

const g = globalThis as typeof globalThis & { __waAntrean?: { ekor: Promise<unknown>; terakhir: number } };

/** Jalankan `kirim` setelah giliran tiba. Pesan pertama setelah lama diam langsung terkirim. */
export function antreKirim<T>(kirim: () => Promise<T>, ambilJeda: () => Promise<Jeda>): Promise<T> {
  const q = (g.__waAntrean ??= { ekor: Promise.resolve(), terakhir: 0 });
  const hasil = q.ekor.then(async () => {
    const { min, max } = await ambilJeda().catch(() => JEDA_BAWAAN);
    const sisa = q.terakhir + (min + Math.random() * (max - min)) * 1000 - Date.now();
    if (sisa > 0) await new Promise((r) => setTimeout(r, sisa));
    try {
      return await kirim();
    } finally {
      q.terakhir = Date.now();
    }
  });
  q.ekor = hasil.catch(() => {});
  return hasil;
}
