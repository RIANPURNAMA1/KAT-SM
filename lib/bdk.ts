import "server-only";
import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import { prisma } from "@/lib/db";
import { normalizeWa } from "@/lib/utils";
import { normalizeAffiliateCode } from "./affiliate-code";

/**
 * Akses READ-ONLY ke database LP-BISNIS-DI-KOREA (BDK). Hanya query SELECT tetap di file ini;
 * tidak ada tulis ke database BDK. Diaktifkan lewat env BDK_DATABASE_URL.
 */

type G = typeof globalThis & { __bdkPool?: mysql.Pool };

export const bdkConfigured = () => Boolean(process.env.BDK_DATABASE_URL);

function pool() {
  const g = globalThis as G;
  if (!g.__bdkPool) {
    g.__bdkPool = mysql.createPool({ uri: process.env.BDK_DATABASE_URL!, connectionLimit: 3, timezone: "Z", connectTimeout: 5000 });
  }
  return g.__bdkPool;
}

async function select<T = RowDataPacket>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (!/^\s*select\b/i.test(sql)) throw new Error("Hanya SELECT yang diizinkan.");
  const [rows] = await pool().query(sql, params);
  return rows as T[];
}

export type BdkBayar = "AKTIF" | "VERIFIKASI" | "DITOLAK" | "BELUM";
export type BdkRow = {
  id: number; nama: string; whatsapp: string; email: string; kabupaten: string; provinsi: string; sumber: string | null;
  createdAt: Date; bayar: BdkBayar; aksesVia: string | null; waiting: string | null; jadwal: string | null;
  videoPersen: number; videoSelesai: boolean; posisi: string | null; ref: string | null; source: string | null;
  wilayah: string; pekerjaan: string; eventStatus: string; ide: string; pendapatan: string | null; tujuan: string; konsultasi: Date | null;
  /** Jadwal BP terakhir peserta beserta absensi & catatan hasil BP (dari admin BDK). */
  sesi: BdkSesi | null;
};

export type BdkSesi = {
  tanggal: string; jam: string; status: string; dibuat: string | null; slotKey: string | null;
  kehadiran: "" | "hadir" | "tidak_hadir"; absenAt: string | null; alasan: string | null;
  suhu: string | null; tags: string[]; catatan: string | null;
  /** Metode BP slot yang dipilih peserta (null = data lama / kolom belum ada). */
  metode: "online" | "offline" | null;
  zoomLink: string | null; lokasiNama: string | null; lokasiAlamat: string | null; mapsLink: string | null;
};

const AKTIF = "p.akses_aktif_at IS NOT NULL";
const PK = (st: string) => `EXISTS (SELECT 1 FROM pembayaran_konsultasi pk WHERE pk.pendaftaran_id = p.id AND pk.status = '${st}')`;
const VERIF = `p.akses_aktif_at IS NULL AND ${PK("menunggu")}`;
const BELUM = `p.akses_aktif_at IS NULL AND NOT ${PK("menunggu")}`;
const WAIT = "EXISTS (SELECT 1 FROM waitinglist w WHERE w.pendaftaran_id = p.id AND w.status IN ('menunggu','diproses'))";

export const BDK_FILTERS: Record<string, string> = { aktif: AKTIF, verifikasi: VERIF, belum: BELUM, waiting: WAIT };

const COLS = `p.id, p.nama, p.whatsapp, p.email, p.kabupaten, p.provinsi, p.sumber, p.created_at, p.akses_aktif_at, p.akses_via,
  p.video_persen, p.video_selesai_at, p.posisi_konsultasi, p.katsm_ref, p.katsm_source,
  p.wilayah, p.status AS pekerjaan, p.event_status, p.ide, p.pendapatan, p.tujuan, p.konsultasi_at,
  (SELECT pk.status FROM pembayaran_konsultasi pk WHERE pk.pendaftaran_id = p.id ORDER BY pk.id DESC LIMIT 1) AS bayar_status,
  (SELECT w.status FROM waitinglist w WHERE w.pendaftaran_id = p.id LIMIT 1) AS wl_status,
  (SELECT CONCAT(js.tanggal, ' ', js.jam) FROM jadwal_sesi js WHERE js.pendaftaran_id = p.id AND js.status IN ('dikonfirmasi','selesai') ORDER BY js.tanggal DESC, js.jam DESC LIMIT 1) AS jadwal`;

/**
 * Kolom catatan hasil BP (suhu_minat, hasil_tags, hasil_catatan) baru ada setelah migrasi BDK "hasil_bp".
 * Dicek sekali (cache 10 menit) supaya query tidak gagal di database BDK yang belum dimigrasi.
 */
let hasilBpCache: { ada: boolean; at: number } | null = null;
async function adaKolomHasilBp() {
  if (hasilBpCache && Date.now() - hasilBpCache.at < 10 * 60_000) return hasilBpCache.ada;
  const [r] = await select<RowDataPacket>(
    "SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'jadwal_sesi' AND COLUMN_NAME IN ('suhu_minat','hasil_tags','hasil_catatan')",
  ).catch(() => [{ n: 0 } as RowDataPacket]);
  hasilBpCache = { ada: Number(r?.n) === 3, at: Date.now() };
  return hasilBpCache.ada;
}

// Kolom metode & lokasi BP di jadwal_slot (online/Zoom atau offline/tempat) — dicek dulu agar aman bila BDK belum migrasi.
let metodeCache: { ada: boolean; at: number } | null = null;
async function adaKolomMetode() {
  if (metodeCache && Date.now() - metodeCache.at < 10 * 60_000) return metodeCache.ada;
  const [r] = await select<RowDataPacket>(
    "SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'jadwal_slot' AND COLUMN_NAME IN ('metode','zoom_link','lokasi_nama','lokasi_alamat','maps_link')",
  ).catch(() => [{ n: 0 } as RowDataPacket]);
  metodeCache = { ada: Number(r?.n) === 5, at: Date.now() };
  return metodeCache.ada;
}

/** COLS + jadwal BP terakhir (aktif/selesai/tidak hadir) sebagai JSON, termasuk absensi, hasil BP, dan metode/lokasi slot bila kolomnya ada. */
async function colsLengkap() {
  const [adaHasil, adaMetode] = await Promise.all([adaKolomHasilBp(), adaKolomMetode()]);
  const hasil = adaHasil ? ", 'suhu', js.suhu_minat, 'tags', js.hasil_tags, 'catatan', js.hasil_catatan" : "";
  const metode = adaMetode
    ? ", 'metode', sl.metode, 'zoomLink', sl.zoom_link, 'lokasiNama', sl.lokasi_nama, 'lokasiAlamat', sl.lokasi_alamat, 'mapsLink', sl.maps_link"
    : "";
  // Slot peserta: tanggal + jam sama, dan kategori = awalan slot_key ("A_2026-12-18_09:00_1").
  const joinSlot = adaMetode
    ? " LEFT JOIN jadwal_slot sl ON sl.tanggal = js.tanggal AND sl.jam = js.jam AND (js.slot_key IS NULL OR js.slot_key LIKE CONCAT(sl.kategori, '\\_%'))"
    : "";
  return `${COLS},
  (SELECT JSON_OBJECT('tanggal', js.tanggal, 'jam', js.jam, 'status', js.status, 'dibuat', js.created_at, 'slotKey', js.slot_key,
      'kehadiran', js.kehadiran, 'absenAt', js.absen_at, 'alasan', js.alasan_tidak_hadir${hasil}${metode})
    FROM jadwal_sesi js${joinSlot} WHERE js.pendaftaran_id = p.id AND js.status IN ('menunggu','dikonfirmasi','selesai','tidak_hadir')
    ORDER BY js.id DESC LIMIT 1) AS sesi_json`;
}

/** DATETIME dari JSON_OBJECT ("2026-12-15 10:02:03.000000", disimpan UTC oleh Prisma) → ISO. */
const isoUtc = (v: unknown) => (typeof v === "string" && v ? new Date(`${v.replace(" ", "T").slice(0, 23)}Z`).toISOString() : null);

function parseSesi(v: unknown): BdkSesi | null {
  let o: Record<string, unknown> | null = null;
  if (typeof v === "string") { try { o = JSON.parse(v); } catch { o = null; } } else if (v && typeof v === "object") o = v as Record<string, unknown>;
  if (!o) return null;
  let tags: unknown = o.tags;
  if (typeof tags === "string") { try { tags = JSON.parse(tags); } catch { tags = []; } }
  const k = String(o.kehadiran ?? "");
  return {
    tanggal: String(o.tanggal ?? ""), jam: String(o.jam ?? ""), status: String(o.status ?? ""), dibuat: isoUtc(o.dibuat),
    slotKey: o.slotKey ? String(o.slotKey) : null,
    kehadiran: k === "hadir" || k === "tidak_hadir" ? k : "", absenAt: isoUtc(o.absenAt), alasan: o.alasan ? String(o.alasan) : null,
    suhu: o.suhu ? String(o.suhu) : null, tags: Array.isArray(tags) ? tags.map(String) : [], catatan: o.catatan ? String(o.catatan) : null,
    metode: o.metode === "offline" ? "offline" : o.metode === "online" ? "online" : null,
    zoomLink: linkAman(o.zoomLink), lokasiNama: o.lokasiNama ? String(o.lokasiNama) : null,
    lokasiAlamat: o.lokasiAlamat ? String(o.lokasiAlamat) : null, mapsLink: linkAman(o.mapsLink),
  };
}

/** Hanya terima link https (mencegah javascript: dsb. saat dirender sebagai href). */
const linkAman = (v: unknown) => (typeof v === "string" && /^https:\/\/\S+$/i.test(v) ? v : null);

/** Kolom tujuan berisi JSON array (atau teks biasa) → "a, b, c". */
function parseTujuan(v: unknown): string {
  if (typeof v !== "string") return "";
  try { const j = JSON.parse(v); return Array.isArray(j) ? j.join(", ") : String(j); } catch { return v; }
}

function map(r: RowDataPacket): BdkRow {
  const bayar: BdkBayar = r.akses_aktif_at ? "AKTIF" : r.bayar_status === "menunggu" ? "VERIFIKASI" : r.bayar_status === "ditolak" ? "DITOLAK" : "BELUM";
  return {
    id: r.id, nama: r.nama, whatsapp: r.whatsapp, email: r.email, kabupaten: r.kabupaten, provinsi: r.provinsi, sumber: r.sumber,
    createdAt: new Date(r.created_at), bayar, aksesVia: r.akses_via,
    waiting: r.wl_status === "menunggu" || r.wl_status === "diproses" ? r.wl_status : null,
    jadwal: r.jadwal, videoPersen: Number(r.video_persen ?? 0), videoSelesai: Boolean(r.video_selesai_at), posisi: r.posisi_konsultasi,
    ref: r.katsm_ref ?? null, source: r.katsm_source ?? null,
    wilayah: r.wilayah ?? "", pekerjaan: r.pekerjaan ?? "", eventStatus: r.event_status ?? "", ide: r.ide ?? "", pendapatan: r.pendapatan ?? null,
    tujuan: parseTujuan(r.tujuan), konsultasi: r.konsultasi_at ? new Date(r.konsultasi_at) : null,
    sesi: parseSesi(r.sesi_json),
  };
}

export async function bdkStats() {
  const [r] = await select<RowDataPacket>(
    `SELECT COUNT(*) AS total,
      COALESCE(SUM(${AKTIF}),0) AS aktif, COALESCE(SUM(${VERIF}),0) AS verifikasi, COALESCE(SUM(${BELUM}),0) AS belum,
      COALESCE(SUM(${WAIT}),0) AS waiting, COALESCE(SUM(p.video_selesai_at IS NOT NULL),0) AS video_selesai,
      COALESCE(SUM(EXISTS (SELECT 1 FROM jadwal_sesi js WHERE js.pendaftaran_id = p.id AND js.status IN ('dikonfirmasi','selesai'))),0) AS berjadwal
     FROM pendaftaran p`,
  );
  return { total: Number(r.total), aktif: Number(r.aktif), verifikasi: Number(r.verifikasi), belum: Number(r.belum), waiting: Number(r.waiting), videoSelesai: Number(r.video_selesai), berjadwal: Number(r.berjadwal) };
}

export async function bdkList(opts: { filter?: string; search?: string; skip: number; take: number }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.filter && BDK_FILTERS[opts.filter]) where.push(`(${BDK_FILTERS[opts.filter]})`);
  if (opts.search) {
    where.push("(p.nama LIKE ? OR p.email LIKE ? OR p.whatsapp LIKE ?)");
    const q = `%${opts.search}%`;
    params.push(q, q, q);
  }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [[c], rows] = await Promise.all([
    select<RowDataPacket>(`SELECT COUNT(*) AS n FROM pendaftaran p ${w}`, params),
    select<RowDataPacket>(`SELECT ${await colsLengkap()} FROM pendaftaran p ${w} ORDER BY p.id DESC LIMIT ? OFFSET ?`, [...params, opts.take, opts.skip]),
  ]);
  return { total: Number(c.n), rows: rows.map(map) };
}

/** Variasi penulisan nomor WA di BDK (format bebas): 62…, 0…, +62…, 8…. */
function waVariants(wa: string) {
  const n = normalizeWa(wa);
  if (!n.startsWith("62")) return n ? [n] : [];
  const local = n.slice(2);
  return [n, `0${local}`, `+${n}`, local];
}

/** Semua penulisan kode affiliate yang dianggap sama (kode lama AFF011 / DSS013 tetap dikenali). */
function varianKode(code: string) {
  const c = normalizeAffiliateCode(code);
  const m = /^DSS(\d+)$/.exec(c);
  if (!m) return [c];
  const n = Number(m[1]);
  const v = [String(n), String(n).padStart(3, "0"), String(n).padStart(5, "0")];
  return [...new Set(v.flatMap((d) => [`DSS${d}`, `AFF${d}`]))];
}

/** Lead yang dibuat oleh webhook BDK sendiri (sudah pasti punya kode ref) — tidak dipakai untuk pencocokan WA/email. */
const LEAD_DARI_BDK = "BDK_WEBHOOK";

/**
 * Pendaftar BDK milik affiliate:
 * 1. Mengisi form BDK lewat link affiliate ini (kode ref = kode affiliate) → pasti milik affiliate.
 * 2. Pendaftar TANPA kode ref yang WA/emailnya cocok dengan lead KAT SM affiliate ini
 *    (lead dari landing page KAT SM, bukan dari webhook BDK).
 * Pendaftar yang membawa kode ref affiliate LAIN tidak pernah dihitung, walau WA/emailnya sama.
 */
export async function bdkMatching(affiliateCode: string | null, contacts: { whatsapp: string; email: string | null; source: string }[]) {
  const kontak = contacts.filter((c) => c.source !== LEAD_DARI_BDK);
  const was = [...new Set(kontak.flatMap((c) => waVariants(c.whatsapp)))];
  const emails = [...new Set(kontak.map((c) => c.email?.trim().toLowerCase()).filter((e): e is string => Boolean(e)))];
  const cond: string[] = [];
  const params: unknown[] = [];
  if (affiliateCode) { cond.push("UPPER(TRIM(p.katsm_ref)) IN (?)"); params.push(varianKode(affiliateCode)); }
  const cocok: string[] = [];
  if (was.length) { cocok.push("p.whatsapp IN (?)"); params.push(was); }
  if (emails.length) { cocok.push("LOWER(p.email) IN (?)"); params.push(emails); }
  if (cocok.length) cond.push(`((p.katsm_ref IS NULL OR TRIM(p.katsm_ref) = '') AND (${cocok.join(" OR ")}))`);
  if (!cond.length) return [];
  const rows = await select<RowDataPacket>(`SELECT ${await colsLengkap()} FROM pendaftaran p WHERE ${cond.join(" OR ")} ORDER BY p.id DESC LIMIT 1000`, params);
  return rows.map(map);
}

/** Affiliate pemilik tiap pendaftar BDK: prioritas kode ref di form BDK, lalu kecocokan WA/email dengan lead KAT SM (produk BDK). */
export async function attributeBdk(rows: BdkRow[]) {
  const out = new Map<number, { affiliateId: number; name: string; code: string | null }>();
  if (!rows.length) return out;
  const codes = [...new Set(rows.map((r) => r.ref ? normalizeAffiliateCode(r.ref) : null).filter((c): c is string => Boolean(c)))];
  const byCode = new Map((await prisma.affiliate.findMany({ where: { code: { in: codes } }, select: { id: true, name: true, code: true } })).map((a) => [a.code, a]));
  // Pencocokan WA/email hanya untuk pendaftar tanpa kode ref (sama dengan bdkMatching).
  const rest = rows.filter((r) => !r.ref?.trim());
  const was = [...new Set(rest.map((r) => normalizeWa(r.whatsapp)).filter(Boolean))];
  const emails = [...new Set(rest.map((r) => r.email.trim().toLowerCase()))];
  const leads = rest.length
    ? await prisma.lead.findMany({
        where: { affiliateId: { not: null }, product: { code: "BDK" }, source: { not: LEAD_DARI_BDK }, OR: [{ whatsapp: { in: was } }, { email: { in: emails } }] },
        select: { whatsapp: true, email: true, affiliate: { select: { id: true, name: true, code: true } } },
        orderBy: { createdAt: "asc" },
      })
    : [];
  for (const r of rows) {
    const a = r.ref ? byCode.get(normalizeAffiliateCode(r.ref)) : undefined;
    if (a) { out.set(r.id, { affiliateId: a.id, name: a.name, code: a.code }); continue; }
    if (r.ref?.trim()) continue; // kode ref tidak dikenal: jangan ditebak dari WA/email
    const wa = normalizeWa(r.whatsapp);
    const em = r.email.trim().toLowerCase();
    const l = leads.find((x) => x.affiliate && (x.whatsapp === wa || (x.email && x.email.toLowerCase() === em)));
    if (l?.affiliate) out.set(r.id, { affiliateId: l.affiliate.id, name: l.affiliate.name, code: l.affiliate.code });
  }
  return out;
}

// ---------------------------------------------------------------- Pembayaran aktivasi
export type BdkPayRow = {
  id: number; pendaftaranId: number; nama: string; whatsapp: string; metode: string; channel: string; pengirim: string;
  bukti: string; jumlah: number; kode: string | null; status: "menunggu" | "dikonfirmasi" | "ditolak"; catatan: string | null;
  verifiedAt: Date | null; createdAt: Date; email: string; aksesAktif: boolean;
};

/** URL publik situs BDK, dipakai untuk membuka file bukti bayar (path relatif di database BDK). */
export const bdkPublicUrl = () => (process.env.BDK_PUBLIC_URL || "https://bisnisdikorea.com").replace(/\/+$/, "");
export const bdkBuktiUrl = (path: string) => (/^https?:\/\//i.test(path) ? path : `${bdkPublicUrl()}${path.startsWith("/") ? "" : "/"}${path}`);

export async function bdkPayStats() {
  const [r] = await select<RowDataPacket>(
    `SELECT COUNT(*) AS total,
      COALESCE(SUM(status='menunggu'),0) AS menunggu, COALESCE(SUM(status='dikonfirmasi'),0) AS dikonfirmasi, COALESCE(SUM(status='ditolak'),0) AS ditolak,
      COALESCE(SUM(CASE WHEN status='dikonfirmasi' THEN jumlah END),0) AS omzet,
      COALESCE(SUM(CASE WHEN status='menunggu' THEN jumlah END),0) AS tertunda
     FROM pembayaran_konsultasi`,
  );
  return { total: Number(r.total), menunggu: Number(r.menunggu), dikonfirmasi: Number(r.dikonfirmasi), ditolak: Number(r.ditolak), omzet: Number(r.omzet), tertunda: Number(r.tertunda) };
}

export async function bdkPayList(opts: { status?: string; search?: string; skip: number; take: number }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status && ["menunggu", "dikonfirmasi", "ditolak"].includes(opts.status)) { where.push("pk.status = ?"); params.push(opts.status); }
  if (opts.search) { where.push("(pk.nama LIKE ? OR pk.email LIKE ? OR pk.whatsapp LIKE ? OR pk.nama_pengirim LIKE ?)"); const q = `%${opts.search}%`; params.push(q, q, q, q); }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [[c], rows] = await Promise.all([
    select<RowDataPacket>(`SELECT COUNT(*) AS n FROM pembayaran_konsultasi pk ${w}`, params),
    select<RowDataPacket>(
      `SELECT pk.*, p.akses_aktif_at FROM pembayaran_konsultasi pk LEFT JOIN pendaftaran p ON p.id = pk.pendaftaran_id ${w} ORDER BY pk.id DESC LIMIT ? OFFSET ?`,
      [...params, opts.take, opts.skip]),
  ]);
  const out: BdkPayRow[] = rows.map((r) => ({
    id: r.id, pendaftaranId: r.pendaftaran_id, nama: r.nama, whatsapp: r.whatsapp, email: r.email, metode: r.metode, channel: r.nama_channel, pengirim: r.nama_pengirim,
    bukti: r.bukti_bayar, jumlah: Number(r.jumlah), kode: r.kode_bayar ?? null, status: r.status, catatan: r.catatan_admin ?? null,
    verifiedAt: r.verified_at ? new Date(r.verified_at) : null, createdAt: new Date(r.created_at), aksesAktif: Boolean(r.akses_aktif_at),
  }));
  return { total: Number(c.n), rows: out };
}

/**
 * "Antrian AI" versi KAT SM, dibaca dari database BDK (antrean AI hidup di memori server BDK, tidak bisa dibaca dari sini):
 * antrian = pembayaran yang masih menunggu verifikasi; hasil = pembayaran dengan catatan admin berawalan "[AI]".
 */
export async function bdkAiQueue() {
  const [queue, results] = await Promise.all([
    select<RowDataPacket>(`SELECT id, nama, jumlah, catatan_admin, created_at FROM pembayaran_konsultasi WHERE status = 'menunggu' ORDER BY id ASC LIMIT 50`),
    select<RowDataPacket>(`SELECT id, nama, jumlah, status, catatan_admin, updated_at FROM pembayaran_konsultasi WHERE catatan_admin LIKE '[AI]%' ORDER BY updated_at DESC LIMIT 15`),
  ]);
  return {
    antrian: queue.map((r) => ({ id: r.id as number, nama: r.nama as string, jumlah: Number(r.jumlah), sejak: new Date(r.created_at).getTime(), perluCek: typeof r.catatan_admin === "string" && r.catatan_admin.startsWith("[AI]") })),
    riwayat: results.map((r) => ({ id: r.id as number, nama: r.nama as string, jumlah: Number(r.jumlah), hasil: (r.status === "dikonfirmasi" ? "disetujui" : "manual") as "disetujui" | "manual", catatan: String(r.catatan_admin).replace(/^\[AI\]\s*/, ""), selesai: new Date(r.updated_at).getTime() })),
  };
}

// ---------------------------------------------------------------- Keuangan (buku transaksi BDK, baca saja)
export type BdkKeuTrx = {
  id: number; tanggal: string; jenis: "masuk" | "keluar"; jumlah: number; kategori: string; rekening: string; keterangan: string;
  pihak: string; sumber: string; dibuatOleh: string; status: "aktif" | "batal"; alasanBatal: string | null;
};
export type BdkKeuFilter = { dari: string; sampai: string; jenis: string; kategori: number; rekening: number; status: string; search: string };

const KEU_SUM = `COALESCE(SUM(CASE WHEN t.jenis='masuk' THEN t.jumlah END),0) AS masuk, COALESCE(SUM(CASE WHEN t.jenis='keluar' THEN t.jumlah END),0) AS keluar`;

/** Total & rincian kategori dalam periode, plus saldo rekening saat ini. Hanya transaksi aktif, sama dengan Ringkasan di BDK. */
export async function bdkKeuRingkasan(dari: string, sampai: string) {
  const [[t], kategori, rekening, semuaKategori] = await Promise.all([
    select<RowDataPacket>(`SELECT ${KEU_SUM}, COUNT(*) AS n FROM keuangan_transaksi t WHERE t.status='aktif' AND t.tanggal BETWEEN ? AND ?`, [dari, sampai]),
    select<RowDataPacket>(
      `SELECT k.id, k.nama, t.jenis, SUM(t.jumlah) AS total, COUNT(*) AS n FROM keuangan_transaksi t JOIN keuangan_kategori k ON k.id = t.kategori_id
       WHERE t.status='aktif' AND t.tanggal BETWEEN ? AND ? GROUP BY k.id, k.nama, t.jenis ORDER BY total DESC`, [dari, sampai]),
    select<RowDataPacket>(
      `SELECT r.id, r.nama, r.aktif, r.saldo_awal AS awal, ${KEU_SUM} FROM keuangan_rekening r
       LEFT JOIN keuangan_transaksi t ON t.rekening_id = r.id AND t.status='aktif'
       GROUP BY r.id, r.nama, r.aktif, r.saldo_awal, r.utama ORDER BY r.utama DESC, r.aktif DESC, r.id`),
    select<RowDataPacket>(`SELECT id, nama, jenis FROM keuangan_kategori ORDER BY jenis DESC, nama`),
  ]);
  const saldo = rekening.map((r) => ({ id: Number(r.id), nama: String(r.nama), aktif: Boolean(r.aktif), saldo: Number(r.awal) + Number(r.masuk) - Number(r.keluar) }));
  return {
    masuk: Number(t.masuk), keluar: Number(t.keluar), laba: Number(t.masuk) - Number(t.keluar), jumlah: Number(t.n),
    kategori: kategori.map((k) => ({ id: Number(k.id), nama: String(k.nama), jenis: k.jenis as "masuk" | "keluar", total: Number(k.total), jumlah: Number(k.n) })),
    rekening: saldo, saldo: saldo.reduce((n, r) => n + r.saldo, 0),
    semuaKategori: semuaKategori.map((k) => ({ id: Number(k.id), nama: String(k.nama), jenis: k.jenis as "masuk" | "keluar" })),
  };
}

export async function bdkKeuTransaksi(f: BdkKeuFilter, skip: number, take: number) {
  const where = ["t.tanggal BETWEEN ? AND ?"];
  const params: unknown[] = [f.dari, f.sampai];
  if (f.status !== "semua") { where.push("t.status = ?"); params.push(f.status === "batal" ? "batal" : "aktif"); }
  if (f.jenis === "masuk" || f.jenis === "keluar") { where.push("t.jenis = ?"); params.push(f.jenis); }
  if (f.kategori) { where.push("t.kategori_id = ?"); params.push(f.kategori); }
  if (f.rekening) { where.push("t.rekening_id = ?"); params.push(f.rekening); }
  if (f.search) { const q = `%${f.search.replace(/[\\%_]/g, "\\$&")}%`; where.push("(t.keterangan LIKE ? OR t.pihak LIKE ?)"); params.push(q, q); }
  const w = where.join(" AND ");
  const [[c], rows] = await Promise.all([
    select<RowDataPacket>(`SELECT COUNT(*) AS n, ${KEU_SUM} FROM keuangan_transaksi t WHERE ${w}`, params),
    select<RowDataPacket>(
      `SELECT t.*, k.nama AS kategori, r.nama AS rekening FROM keuangan_transaksi t JOIN keuangan_kategori k ON k.id = t.kategori_id
       JOIN keuangan_rekening r ON r.id = t.rekening_id WHERE ${w} ORDER BY t.tanggal DESC, t.id DESC LIMIT ? OFFSET ?`, [...params, take, skip]),
  ]);
  const out: BdkKeuTrx[] = rows.map((r) => ({
    id: r.id, tanggal: String(r.tanggal), jenis: r.jenis, jumlah: Number(r.jumlah), kategori: r.kategori, rekening: r.rekening, keterangan: r.keterangan,
    pihak: r.pihak, sumber: r.sumber, dibuatOleh: r.dibuat_oleh, status: r.status, alasanBatal: r.alasan_batal ?? null,
  }));
  return { total: Number(c.n), masuk: Number(c.masuk), keluar: Number(c.keluar), rows: out };
}

/** Tabel keuangan belum ada: BDK yang terpasang masih versi lama (migrasi belum dijalankan). */
export const bdkTabelBelumAda = (e: unknown) => (e as { code?: string } | null)?.code === "ER_NO_SUCH_TABLE";

// ---------------------------------------------------------------- Jadwal / Business Presentation (sesi konsultasi lanjutan)
export type BdkSesiRow = {
  id: number; pendaftaranId: number; nama: string; whatsapp: string; posisi: string | null; tanggal: string; jam: string;
  status: "dikonfirmasi" | "selesai" | "batal" | "ditolak"; catatan: string | null; createdAt: Date;
};

export async function bdkJadwalStats() {
  const [r] = await select<RowDataPacket>(
    `SELECT COUNT(*) AS total, COALESCE(SUM(status='dikonfirmasi'),0) AS dikonfirmasi, COALESCE(SUM(status='selesai'),0) AS selesai,
      COALESCE(SUM(status IN ('batal','ditolak')),0) AS batal FROM jadwal_sesi`,
  );
  const [w] = await select<RowDataPacket>(`SELECT COALESCE(SUM(status IN ('menunggu','diproses')),0) AS antre FROM waitinglist`);
  return { total: Number(r.total), dikonfirmasi: Number(r.dikonfirmasi), selesai: Number(r.selesai), batal: Number(r.batal), antre: Number(w.antre) };
}

export async function bdkSesiList(opts: { status?: string; search?: string; skip: number; take: number }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status && ["dikonfirmasi", "selesai", "batal", "ditolak"].includes(opts.status)) { where.push("s.status = ?"); params.push(opts.status); }
  if (opts.search) { where.push("(p.nama LIKE ? OR p.email LIKE ? OR p.whatsapp LIKE ?)"); const q = `%${opts.search}%`; params.push(q, q, q); }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [[c], rows] = await Promise.all([
    select<RowDataPacket>(`SELECT COUNT(*) AS n FROM jadwal_sesi s JOIN pendaftaran p ON p.id = s.pendaftaran_id ${w}`, params),
    select<RowDataPacket>(
      `SELECT s.*, p.nama, p.whatsapp, p.posisi_konsultasi FROM jadwal_sesi s JOIN pendaftaran p ON p.id = s.pendaftaran_id ${w}
       ORDER BY s.tanggal DESC, s.jam DESC LIMIT ? OFFSET ?`, [...params, opts.take, opts.skip]),
  ]);
  const out: BdkSesiRow[] = rows.map((r) => ({
    id: r.id, pendaftaranId: r.pendaftaran_id, nama: r.nama, whatsapp: r.whatsapp, posisi: r.posisi_konsultasi ?? null,
    tanggal: r.tanggal, jam: r.jam, status: r.status, catatan: r.catatan ?? null, createdAt: new Date(r.created_at),
  }));
  return { total: Number(c.n), rows: out };
}

/** Slot jadwal aktif beserta jumlah kursi terisi (slot_key tidak null = kursi dipakai). */
export async function bdkSlots() {
  const rows = await select<RowDataPacket>(
    `SELECT sl.id, sl.kategori, sl.tanggal, sl.jam, sl.kuota, sl.aktif,
      (SELECT COUNT(*) FROM jadwal_sesi js WHERE js.slot_key IS NOT NULL AND js.slot_key LIKE CONCAT(sl.kategori, '\\_', sl.tanggal, '\\_', sl.jam, '\\_%')) AS terisi
     FROM jadwal_slot sl ORDER BY sl.tanggal DESC, sl.jam DESC LIMIT 300`,
  );
  return rows.map((r) => ({ id: r.id as number, kategori: r.kategori as string, tanggal: r.tanggal as string, jam: r.jam as string, kuota: Number(r.kuota), aktif: Boolean(r.aktif), terisi: Number(r.terisi), sisa: Math.max(0, Number(r.kuota) - Number(r.terisi)) }));
}

export async function bdkWaitinglist() {
  const rows = await select<RowDataPacket>(
    `SELECT w.id, w.pendaftaran_id, w.posisi, w.status, w.catatan, w.created_at, p.nama, p.whatsapp, p.email
     FROM waitinglist w JOIN pendaftaran p ON p.id = w.pendaftaran_id WHERE w.status IN ('menunggu','diproses') ORDER BY w.id ASC LIMIT 200`,
  );
  return rows.map((r) => ({ id: r.id as number, pendaftaranId: r.pendaftaran_id as number, nama: r.nama as string, whatsapp: r.whatsapp as string, email: r.email as string, posisi: (r.posisi ?? null) as string | null, status: r.status as string, catatan: (r.catatan ?? null) as string | null, createdAt: new Date(r.created_at).toISOString() }));
}

/** Peserta aktif (terjadwal/selesai) beserta slotnya, dicocokkan ke slot lewat tanggal + jam + kategori (posisi, bawaan A). */
export async function bdkSlotPeserta() {
  const rows = await select<RowDataPacket>(
    `SELECT s.id, s.tanggal, s.jam, s.status, s.catatan, p.id AS pid, p.nama, p.whatsapp, p.email, p.posisi_konsultasi
     FROM jadwal_sesi s JOIN pendaftaran p ON p.id = s.pendaftaran_id WHERE s.status IN ('dikonfirmasi','selesai') ORDER BY s.id ASC LIMIT 3000`,
  );
  return rows.map((r) => ({ id: r.id as number, tanggal: r.tanggal as string, jam: r.jam as string, status: r.status as string, catatan: (r.catatan ?? null) as string | null, nama: r.nama as string, whatsapp: r.whatsapp as string, email: r.email as string, kategori: ((r.posisi_konsultasi as string | null) || "A").toUpperCase() }));
}

// ---------------------------------------------------------------- Video tracking
export async function bdkVideoStats() {
  const [r] = await select<RowDataPacket>(
    `SELECT COUNT(*) AS total, COALESCE(SUM(video_selesai_at IS NOT NULL),0) AS selesai,
      COALESCE(SUM(video_selesai_at IS NULL AND video_mulai_at IS NOT NULL),0) AS proses,
      COALESCE(SUM(video_mulai_at IS NULL),0) AS belum,
      COALESCE(SUM(video_selesai_at IS NULL AND video_terakhir_at > (UTC_TIMESTAMP() - INTERVAL 2 MINUTE)),0) AS menonton
     FROM pendaftaran WHERE akses_aktif_at IS NOT NULL`,
  );
  return { total: Number(r.total), selesai: Number(r.selesai), proses: Number(r.proses), belum: Number(r.belum), menonton: Number(r.menonton) };
}

export async function bdkVideoList(opts: { status?: string; search?: string; skip: number; take: number }) {
  const where: string[] = ["akses_aktif_at IS NOT NULL"];
  const params: unknown[] = [];
  const f: Record<string, string> = {
    selesai: "video_selesai_at IS NOT NULL",
    proses: "video_selesai_at IS NULL AND video_mulai_at IS NOT NULL",
    belum: "video_mulai_at IS NULL",
    menonton: "video_selesai_at IS NULL AND video_terakhir_at > (UTC_TIMESTAMP() - INTERVAL 2 MINUTE)",
  };
  if (opts.status && f[opts.status]) where.push(`(${f[opts.status]})`);
  if (opts.search) { where.push("(nama LIKE ? OR email LIKE ? OR whatsapp LIKE ?)"); const q = `%${opts.search}%`; params.push(q, q, q); }
  const w = `WHERE ${where.join(" AND ")}`;
  const [[c], rows] = await Promise.all([
    select<RowDataPacket>(`SELECT COUNT(*) AS n FROM pendaftaran ${w}`, params),
    select<RowDataPacket>(`SELECT id, nama, email, whatsapp, video_persen, video_mulai_at, video_terakhir_at, video_selesai_at FROM pendaftaran ${w} ORDER BY COALESCE(video_terakhir_at, created_at) DESC LIMIT ? OFFSET ?`, [...params, opts.take, opts.skip]),
  ]);
  return {
    total: Number(c.n),
    rows: rows.map((r) => ({
      id: r.id as number, nama: r.nama as string, email: r.email as string, whatsapp: r.whatsapp as string, persen: Number(r.video_persen ?? 0),
      mulaiAt: r.video_mulai_at ? new Date(r.video_mulai_at) : null, terakhirAt: r.video_terakhir_at ? new Date(r.video_terakhir_at) : null, selesaiAt: r.video_selesai_at ? new Date(r.video_selesai_at) : null,
    })),
  };
}

// ---------------------------------------------------------------- Kupon
export async function bdkKuponList() {
  const rows = await select<RowDataPacket>(`SELECT id, kode, kuota, terpakai, aktif, berlaku_sampai, catatan, created_at FROM kupon ORDER BY id DESC LIMIT 200`);
  return rows.map((r) => ({ id: r.id as number, kode: r.kode as string, kuota: Number(r.kuota), terpakai: Number(r.terpakai), aktif: Boolean(r.aktif), berlakuSampai: r.berlaku_sampai ? new Date(r.berlaku_sampai) : null, catatan: (r.catatan ?? null) as string | null, createdAt: new Date(r.created_at) }));
}

/** Ringkasan untuk halaman utama Bisnis di Korea: omzet aktivasi & pendaftar 14 hari terakhir. */
export async function bdkDaily() {
  const rows = await select<RowDataPacket>(
    `SELECT DATE(CONVERT_TZ(created_at, '+00:00', '+07:00')) AS d, COUNT(*) AS n FROM pendaftaran
     WHERE created_at >= (UTC_TIMESTAMP() - INTERVAL 14 DAY) GROUP BY d ORDER BY d`,
  );
  return rows.map((r) => ({ date: String(r.d instanceof Date ? r.d.toISOString().slice(0, 10) : r.d).slice(0, 10), n: Number(r.n) }));
}

export const BDK_BAYAR_LABEL: Record<BdkBayar, string> = { AKTIF: "Join BDK", VERIFIKASI: "Menunggu verifikasi", DITOLAK: "Ditolak", BELUM: "Belum bayar" };

const HARGA_DEFAULT = 99000; // sama dengan HARGA_KONSULTASI di BDK
const HARGA_KEY = "pembayaran_harga"; // KEY_HARGA di tabel pengaturan BDK

/** Harga aktivasi yang berlaku di BDK (diatur admin BDK di Pengaturan). */
export async function bdkHarga(): Promise<number> {
  const rows = await select<RowDataPacket>("SELECT value FROM pengaturan WHERE `key` = ? LIMIT 1", [HARGA_KEY]);
  const n = Number(rows[0]?.value);
  return Number.isInteger(n) && n >= 1000 && n <= 100_000_000 ? n : HARGA_DEFAULT;
}

let lastSync = 0;
/** Samakan harga produk BDK di KAT SM dengan harga aktivasi di BDK (maks. sekali per 30 detik). */
export async function syncBdkPrice(force = false) {
  if (!bdkConfigured() || (!force && Date.now() - lastSync < 30_000)) return;
  lastSync = Date.now();
  try {
    const harga = await bdkHarga();
    const r = await prisma.product.updateMany({ where: { code: "BDK", price: { not: harga } }, data: { price: harga } });
    if (r.count) console.log(`[bdk] harga produk BDK disinkronkan ke ${harga}`);
  } catch (e) {
    console.error("[bdk] gagal sinkron harga", e);
  }
}

// ---------------------------------------------------------------- Dashboard (sama dengan dashboard LP-BISNIS-DI-KOREA)
export type BdkStatusOpt = { value: string; label: string; warna: string };
const DEFAULT_STATUS: BdkStatusOpt[] = [
  { value: "", label: "Belum ikut", warna: "slate" },
  { value: "join", label: "Sudah join bisnis", warna: "amber" },
  { value: "webinar", label: "Ikut webinar", warna: "sky" },
  { value: "seminar", label: "Ikut seminar", warna: "emerald" },
  { value: "keduanya", label: "Webinar & seminar", warna: "blue" },
];

export async function bdkDashboard() {
  const DAY = 86400000, RANGE = 75;
  const now = new Date();
  const keyOf = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const keys = Array.from({ length: RANGE }, (_, i) => keyOf(new Date(now.getTime() - (RANGE - 1 - i) * DAY)));

  let statusList = DEFAULT_STATUS;
  try {
    const sj = await select<RowDataPacket>("SELECT value, label, warna FROM status_join ORDER BY urutan ASC, id ASC");
    if (sj.length) statusList = sj.map((r) => ({ value: String(r.value ?? ""), label: String(r.label), warna: String(r.warna ?? "slate") }));
  } catch { /* tabel belum ada: pakai bawaan */ }

  const grp = async (col: string) => (await select<RowDataPacket>(`SELECT ${col} AS k, COUNT(*) AS n FROM pendaftaran GROUP BY ${col} ORDER BY n DESC`)).map((r) => ({ k: String(r.k ?? ""), n: Number(r.n) }));
  const [dayRows, prov, byStatus, byIde, bySumber, byEventRaw, recent, total] = await Promise.all([
    select<RowDataPacket>(`SELECT DATE(CONVERT_TZ(created_at, '+00:00', '+07:00')) AS d, COUNT(*) AS n FROM pendaftaran WHERE created_at >= (UTC_TIMESTAMP() - INTERVAL ${RANGE + 1} DAY) GROUP BY d`),
    select<RowDataPacket>("SELECT provinsi, kabupaten, COUNT(*) AS n FROM pendaftaran GROUP BY provinsi, kabupaten"),
    grp("status"), grp("ide"), grp("sumber"), grp("event_status"),
    select<RowDataPacket>("SELECT id, nama, email, provinsi, kabupaten, status, created_at FROM pendaftaran ORDER BY id DESC LIMIT 5"),
    select<RowDataPacket>("SELECT COUNT(*) AS n FROM pendaftaran"),
  ]);

  const bucket = new Map<string, number>();
  for (const r of dayRows) { const k = String(r.d instanceof Date ? r.d.toISOString().slice(0, 10) : r.d).slice(0, 10); bucket.set(k, Number(r.n)); }
  const daily = keys.map((date) => ({ date, count: bucket.get(date) ?? 0 }));
  const sumBack = (from: number, len: number) => { let t = 0; for (let i = 0; i < len; i++) { const idx = RANGE - 1 - (from + i); if (idx >= 0 && idx < RANGE) t += daily[idx].count; } return t; };
  const [ty, tm, td] = keys[RANGE - 1].split("-").map(Number);
  const dow = new Date(Date.UTC(ty, tm - 1, td)).getUTCDay();
  const elapsedWeek = dow === 0 ? 7 : dow, elapsedMonth = td, prevMonthLen = new Date(Date.UTC(ty, tm - 1, 0)).getUTCDate();

  const provMap = new Map<string, number>();
  for (const r of prov) {
    const label = r.provinsi === "Luar Negeri" ? `Luar Negeri - ${r.kabupaten}` : r.provinsi || r.kabupaten || "Tidak diisi";
    provMap.set(label, (provMap.get(label) ?? 0) + Number(r.n));
  }
  const fmt = (a: { k: string; n: number }[]) => a.map((x) => ({ label: x.k || "Tidak diisi", value: x.n }));
  const evLabel = (v: string) => statusList.find((o) => o.value === v)?.label ?? (v || "Belum ikut");

  const eventPeople: Record<string, { count: number; people: { id: number; nama: string; whatsapp: string; domisili: string; createdAt: string }[] }> = {};
  await Promise.all(statusList.map(async (o) => {
    const [[c], rows] = await Promise.all([
      select<RowDataPacket>("SELECT COUNT(*) AS n FROM pendaftaran WHERE event_status = ?", [o.value]),
      select<RowDataPacket>("SELECT id, nama, whatsapp, provinsi, kabupaten, created_at FROM pendaftaran WHERE event_status = ? ORDER BY id DESC LIMIT 8", [o.value]),
    ]);
    eventPeople[o.value] = {
      count: Number(c.n),
      people: rows.map((r) => ({ id: r.id as number, nama: r.nama as string, whatsapp: String(r.whatsapp ?? ""), domisili: r.provinsi === "Luar Negeri" ? r.kabupaten : r.provinsi || r.kabupaten, createdAt: new Date(r.created_at).toISOString() })),
    };
  }));

  return {
    statusList,
    stats: {
      total: Number(total[0].n), today: sumBack(0, 1), week: sumBack(0, elapsedWeek), month: sumBack(0, elapsedMonth),
      prev: { today: sumBack(1, 1), week: sumBack(7, elapsedWeek), month: sumBack(prevMonthLen, elapsedMonth) },
      daily,
      byProvinsi: [...provMap.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 10),
      byStatus: fmt(byStatus), byIde: fmt(byIde), bySumber: fmt(bySumber),
      byEvent: byEventRaw.map((x) => ({ label: evLabel(x.k), value: x.n })),
      eventPeople,
      recent: recent.map((r) => ({ id: r.id as number, nama: r.nama as string, email: r.email as string, provinsi: r.provinsi as string, kabupaten: r.kabupaten as string, status: r.status as string, createdAt: new Date(r.created_at).toISOString() })),
    },
  };
}

// ---------------------------------------------------------------- Funnel link member (tahap di situs BDK)
/** Tahap yang dicatat situs BDK (tabel funnel_event) untuk pengunjung dari link member KAT SM. */
export const BDK_FUNNEL_TAHAP = ["lihat_lp", "klik_daftar", "buka_form", "mulai_isi"] as const;
export type BdkFunnelTahap = (typeof BDK_FUNNEL_TAHAP)[number];
/** Jumlah per kode member dalam beberapa rentang waktu: tahap = pengunjung unik, kirim/bayar = pendaftar. */
export type BdkFunnelAngka = Record<BdkFunnelTahap | "kirim" | "bayar", number>;
export const funnelKosong = (): BdkFunnelAngka => ({ lihat_lp: 0, klik_daftar: 0, buka_form: 0, mulai_isi: 0, kirim: 0, bayar: 0 });

let funnelTabelCache: { ada: boolean; at: number } | null = null;
async function adaTabelFunnel() {
  if (funnelTabelCache && Date.now() - funnelTabelCache.at < 10 * 60_000) return funnelTabelCache.ada;
  const [r] = await select<RowDataPacket>(
    "SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'funnel_event'",
  ).catch(() => [{ n: 0 } as RowDataPacket]);
  funnelTabelCache = { ada: Number(r?.n) === 1, at: Date.now() };
  return funnelTabelCache.ada;
}

/**
 * Funnel per kode member untuk beberapa rentang sekaligus (mis. 7/30/90 hari).
 * `ranges` = daftar { key, from, to? }. `affiliateCode` diisi → hanya member itu (semua variasi kodenya).
 * Hasil: Map<kode ternormalisasi, Record<rangeKey, BdkFunnelAngka>>.
 */
export async function bdkFunnel(ranges: { key: string; from: Date; to?: Date }[], affiliateCode?: string | null) {
  const out = new Map<string, Record<string, BdkFunnelAngka>>();
  if (!bdkConfigured() || !ranges.length) return out;
  const row = (ref: string) => {
    const k = normalizeAffiliateCode(ref);
    let r = out.get(k);
    if (!r) { r = Object.fromEntries(ranges.map((x) => [x.key, funnelKosong()])); out.set(k, r); }
    return r;
  };
  // Tanpa batas akhir: pakai besok, supaya beda zona waktu jam server tidak memotong data hari ini.
  const sampai = new Date(Date.now() + 86400_000);
  const minFrom = new Date(Math.min(...ranges.map((r) => r.from.getTime())));
  const kode = affiliateCode ? varianKode(affiliateCode) : null;
  const dalam = (col: string) => ranges.map(() => `${col} >= ? AND ${col} <= ?`);
  const batas = ranges.flatMap((r) => [r.from, r.to ?? sampai]);

  const sqlP = `SELECT UPPER(TRIM(p.katsm_ref)) AS ref,
      ${dalam("p.created_at").map((c, i) => `COALESCE(SUM(${c}),0) AS k${i}, COALESCE(SUM(${c} AND p.akses_aktif_at IS NOT NULL),0) AS b${i}`).join(", ")}
    FROM pendaftaran p
    WHERE p.katsm_ref IS NOT NULL AND TRIM(p.katsm_ref) <> '' AND p.created_at >= ? ${kode ? "AND UPPER(TRIM(p.katsm_ref)) IN (?)" : ""}
    GROUP BY ref`;
  const paramsP = [...ranges.flatMap((r) => [r.from, r.to ?? sampai, r.from, r.to ?? sampai]), minFrom, ...(kode ? [kode] : [])];

  const adaTabel = await adaTabelFunnel();
  const sqlF = `SELECT UPPER(TRIM(katsm_ref)) AS ref, tahap,
      ${dalam("created_at").map((c, i) => `COUNT(DISTINCT CASE WHEN ${c} THEN vid END) AS n${i}`).join(", ")}
    FROM funnel_event
    WHERE created_at >= ? ${kode ? "AND UPPER(TRIM(katsm_ref)) IN (?)" : ""}
    GROUP BY ref, tahap`;
  const paramsF = [...batas, minFrom, ...(kode ? [kode] : [])];

  const [pRows, fRows] = await Promise.all([
    select<RowDataPacket>(sqlP, paramsP),
    adaTabel ? select<RowDataPacket>(sqlF, paramsF) : Promise.resolve([] as RowDataPacket[]),
  ]);
  for (const r of pRows) {
    const x = row(String(r.ref));
    ranges.forEach((g, i) => { x[g.key].kirim += Number(r[`k${i}`]) || 0; x[g.key].bayar += Number(r[`b${i}`]) || 0; });
  }
  for (const r of fRows) {
    const t = String(r.tahap) as BdkFunnelTahap;
    if (!(BDK_FUNNEL_TAHAP as readonly string[]).includes(t)) continue;
    const x = row(String(r.ref));
    ranges.forEach((g, i) => { x[g.key][t] += Number(r[`n${i}`]) || 0; });
  }
  return out;
}
