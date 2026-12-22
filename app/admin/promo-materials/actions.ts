"use server";

import { revalidatePath } from "next/cache";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { saveUpload } from "@/lib/upload";
import { driveKey, isDriveUrl } from "@/lib/services/amunisi";
import { optStr, str, toInt } from "@/lib/utils";

const POSTER_PREFIX = "/uploads/promo/";

async function removePoster(url: string | null | undefined) {
  if (!url || !url.startsWith(POSTER_PREFIX) || /[\\/]\.\./.test(url)) return;
  if (await prisma.promoMaterial.count({ where: { url } })) return;
  await unlink(path.join(process.cwd(), "public", url)).catch(() => {});
}

function done(message: string): ActionState {
  revalidatePath("/admin/promo-materials");
  revalidatePath("/member/tools/amunisi");
  revalidatePath("/member/program", "layout");
  return { ok: true, message };
}

async function read(fd: FormData, existingUrl?: string) {
  const kind = str(fd.get("kind")) === "VIDEO" ? "VIDEO" : "POSTER";
  const title = str(fd.get("title"));
  if (title.length < 3 || title.length > 150) throw new Error("Judul 3–150 karakter.");
  let url = existingUrl ?? "";
  if (kind === "VIDEO") {
    url = str(fd.get("url"));
    if (!/^https?:\/\//i.test(url) || url.length > 500) throw new Error("Isi link video (http/https).");
  } else {
    const up = await saveUpload(fd.get("image"), "promo");
    if (up) url = up;
    if (!url.startsWith(POSTER_PREFIX)) throw new Error("Upload gambar poster (JPG/PNG/WEBP, maks. 4 MB).");
  }
  // Target: "P:<id>" program, "E:<id>" event, kosong = umum.
  const target = str(fd.get("target"));
  const tid = Number(target.slice(2));
  let productId: number | null = null;
  let eventId: number | null = null;
  if (target.startsWith("P:") && Number.isInteger(tid)) {
    if (!(await prisma.product.count({ where: { id: tid } }))) throw new Error("Program tidak ditemukan.");
    productId = tid;
  } else if (target.startsWith("E:") && Number.isInteger(tid)) {
    if (!(await prisma.event.count({ where: { id: tid } }))) throw new Error("Event tidak ditemukan.");
    eventId = tid;
  }
  return {
    kind, title, url, productId, eventId,
    caption: optStr(fd.get("caption"))?.slice(0, 5000) ?? null,
    description: optStr(fd.get("description"))?.slice(0, 1000) ?? null,
    isActive: fd.get("isActive") === "on",
  };
}

export async function createPromo(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "create");
    const data = await read(fd);
    const last = await prisma.promoMaterial.aggregate({ where: { kind: data.kind }, _max: { sortOrder: true } });
    const row = await prisma.promoMaterial.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    await audit(actor, "PROMO_MATERIAL_CREATED", "affiliate", row.id, null, row);
    return done("Materi ditambahkan.");
  } catch (e) { return fail(e); }
}

export async function updatePromo(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const before = await prisma.promoMaterial.findUniqueOrThrow({ where: { id } });
    const data = await read(fd, before.url);
    const after = await prisma.promoMaterial.update({ where: { id }, data: { ...data, kind: before.kind } });
    if (before.url !== after.url) await removePoster(before.url);
    await audit(actor, "PROMO_MATERIAL_UPDATED", "affiliate", id, before, after);
    return done("Materi disimpan.");
  } catch (e) { return fail(e); }
}

export async function deletePromo(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "delete");
    const id = toInt(fd.get("id"));
    const before = await prisma.promoMaterial.findUniqueOrThrow({ where: { id } });
    await prisma.promoMaterial.delete({ where: { id } });
    await removePoster(before.url);
    await audit(actor, "PROMO_MATERIAL_DELETED", "affiliate", id, before, null);
    return done("Materi dihapus.");
  } catch (e) { return fail(e); }
}

export async function movePromo(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const id = toInt(fd.get("id"));
    const dir = str(fd.get("dir")) === "up" ? -1 : 1;
    const row = await prisma.promoMaterial.findUniqueOrThrow({ where: { id } });
    const all = await prisma.promoMaterial.findMany({ where: { kind: row.kind }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true } });
    const i = all.findIndex((v) => v.id === id);
    const j = i + dir;
    if (j < 0 || j >= all.length) return { ok: true };
    const order = all.map((v) => v.id);
    [order[i], order[j]] = [order[j], order[i]];
    await prisma.$transaction(order.map((vid, k) => prisma.promoMaterial.update({ where: { id: vid }, data: { sortOrder: k + 1 } })));
    await audit(actor, "PROMO_MATERIAL_REORDERED", "affiliate", id, null, { dir: dir < 0 ? "up" : "down" });
    return done("Urutan diperbarui.");
  } catch (e) { return fail(e); }
}

/** Link folder Google Drive per program untuk halaman Amunisi Promosi member. Dikosongkan = "Segera hadir". */
export async function saveDriveLinks(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("affiliate", "update");
    const products = await prisma.product.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true } });
    const next = products.map((p) => ({ key: driveKey(p.id), name: p.name, value: str(fd.get(driveKey(p.id))) }));
    const bad = next.find((n) => n.value && (!isDriveUrl(n.value) || n.value.length > 1000));
    if (bad) throw new Error(`Link ${bad.name} harus link Google Drive (https://drive.google.com/...).`);
    await prisma.$transaction(next.map(({ key, value }) => prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })));
    await audit(actor, "PROMO_DRIVE_LINKS_SAVED", "affiliate", "amunisi", null, Object.fromEntries(next.map((n) => [n.key, n.value])));
    return done("Link folder disimpan.");
  } catch (e) { return fail(e); }
}
