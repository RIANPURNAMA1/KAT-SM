"use server";

import { revalidatePath } from "next/cache";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { bdkApi } from "@/lib/bdk-api";

export type Res = { ok: boolean; error?: string; message?: string };
const err = (e: unknown): Res => ({ ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan." });
const done = (message: string, path: string): Res => { revalidatePath(path); return { ok: true, message }; };

/** Konfirmasi / tolak pembayaran (BDK mengirim email ke peserta). */
export async function verifikasiPembayaran(id: number, status: "dikonfirmasi" | "ditolak", catatan: string): Promise<Res> {
  try {
    const admin = await requireAction("lead", "update");
    if (status === "ditolak" && !catatan.trim()) return { ok: false, error: "Alasan penolakan wajib diisi." };
    const r = await bdkApi("PUT", `/pembayaran/${id}`, { status, catatan: catatan.trim() });
    if (!r.ok) return { ok: false, error: r.error };
    await audit(admin, status === "dikonfirmasi" ? "BDK_PAY_CONFIRMED" : "BDK_PAY_REJECTED", "lead", String(id), null, { catatan });
    return done(status === "dikonfirmasi" ? "Pembayaran dikonfirmasi." : "Pembayaran ditolak.", "/admin/bdk/pembayaran");
  } catch (e) { return err(e); }
}

export interface SlotInput { kategori: string; tanggal: string; jam: string; kuota: number }

export async function simpanSlot(id: number | null, v: SlotInput): Promise<Res> {
  try {
    const admin = await requireAction("lead", "update");
    const body = { kategori: v.kategori, tanggal: v.tanggal, jam: v.jam, kuota: Number(v.kuota) };
    const r = id ? await bdkApi("PATCH", `/jadwal/slot/${id}`, body) : await bdkApi("POST", "/jadwal/slot", body);
    if (!r.ok) return { ok: false, error: r.error };
    await audit(admin, id ? "BDK_SLOT_UPDATED" : "BDK_SLOT_CREATED", "lead", String(id ?? "new"), null, body);
    return done(id ? "Slot diperbarui." : "Slot ditambahkan.", "/admin/bdk/jadwal");
  } catch (e) { return err(e); }
}

export async function aktifkanSlot(id: number, aktif: boolean): Promise<Res> {
  try {
    const admin = await requireAction("lead", "update");
    const r = await bdkApi("PATCH", `/jadwal/slot/${id}`, { aktif });
    if (!r.ok) return { ok: false, error: r.error };
    await audit(admin, "BDK_SLOT_TOGGLED", "lead", String(id), null, { aktif });
    return done(aktif ? "Slot diaktifkan." : "Slot dinonaktifkan.", "/admin/bdk/jadwal");
  } catch (e) { return err(e); }
}

export async function hapusSlot(id: number): Promise<Res> {
  try {
    const admin = await requireAction("lead", "update");
    const r = await bdkApi("DELETE", `/jadwal/slot/${id}`);
    if (!r.ok) return { ok: false, error: r.error };
    await audit(admin, "BDK_SLOT_DELETED", "lead", String(id), null, null);
    return done("Slot dihapus.", "/admin/bdk/jadwal");
  } catch (e) { return err(e); }
}

export interface KandidatPeserta { id: number; nama: string; whatsapp: string; email: string; posisi: string | null; aktif: boolean; waiting: boolean }

export async function cariPeserta(slotId: number, search: string, page = 1): Promise<{ ok: boolean; error?: string; rows: KandidatPeserta[]; total: number; adaLagi: boolean }> {
  try {
    await requireAction("lead", "view");
    const q = new URLSearchParams({ search, page: String(page) });
    const r = await bdkApi<{ data: KandidatPeserta[]; total: number; ada_lagi: boolean }>("GET", `/jadwal/slot/${slotId}/peserta?${q}`);
    if (!r.ok) return { ok: false, error: r.error, rows: [], total: 0, adaLagi: false };
    return { ok: true, rows: r.data.data, total: r.data.total, adaLagi: r.data.ada_lagi };
  } catch (e) { return { ok: false, error: err(e).error, rows: [], total: 0, adaLagi: false }; }
}

export async function tambahPeserta(slotId: number, ids: number[]): Promise<Res> {
  try {
    const admin = await requireAction("lead", "update");
    const r = await bdkApi<{ berhasil: { id: number; nama: string }[]; gagal: { nama: string; alasan: string }[] }>("POST", `/jadwal/slot/${slotId}/peserta`, { pendaftaranIds: ids });
    if (!r.ok) return { ok: false, error: r.error };
    await audit(admin, "BDK_SLOT_PESERTA_ADDED", "lead", String(slotId), null, { ids });
    const { berhasil, gagal } = r.data;
    const extra = gagal.length ? ` Gagal: ${gagal.map((g) => `${g.nama} (${g.alasan})`).join(", ")}` : "";
    return done(`${berhasil.length} peserta ditambahkan.${extra}`, "/admin/bdk/jadwal");
  } catch (e) { return err(e); }
}
