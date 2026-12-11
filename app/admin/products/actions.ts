"use server";

import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { optStr, str, toInt } from "@/lib/utils";
import { saveUpload } from "@/lib/upload";

async function readProduct(fd: FormData) {
  const code = str(fd.get("code")).toUpperCase();
  const name = str(fd.get("name"));
  const price = toInt(fd.get("price"), -1);
  const percent = Number(str(fd.get("commissionPercent")).replace(",", "."));
  const commissionBase = str(fd.get("commissionBase")) === "NET" ? "NET" : "GROSS";
  const externalUrl = optStr(fd.get("externalUrl"));
  const image = await saveUpload(fd.get("image"), "banners");
  if (!/^[A-Z0-9_-]{2,20}$/.test(code)) throw new Error("Kode program 2–20 karakter (huruf besar, angka, - atau _).");
  if (name.length < 2) throw new Error("Nama program wajib diisi.");
  if (price < 0) throw new Error("Harga tidak valid.");
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new Error("Persentase komisi harus 0–100.");
  if (externalUrl && !/^https?:\/\//i.test(externalUrl)) throw new Error("URL tujuan harus diawali http:// atau https://");
  return {
    code, name, price, commissionPercent: Math.round(percent * 100) / 100, commissionBase: commissionBase as "GROSS" | "NET",
    description: optStr(fd.get("description")), externalUrl, comingSoon: fd.get("comingSoon") === "on",
    ...(image ? { imageUrl: image } : {}),
  };
}

/** PROD-001 */
export async function createProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("product", "create");
    const data = await readProduct(fd);
    if (await prisma.product.findUnique({ where: { code: data.code } })) throw new Error(`Kode ${data.code} sudah dipakai.`);
    const p = await prisma.product.create({ data });
    await audit(actor, "PRODUCT_CREATED", "product", p.id, null, p);
    return { ok: true, message: "Program ditambahkan." };
  } catch (e) { return fail(e); }
}

/** PROD-002/005/006 — perubahan harga & komisi dicatat terpisah di audit log. Komisi lama tidak berubah (snapshot). */
export async function updateProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("product", "update");
    const id = toInt(fd.get("id"));
    const data = await readProduct(fd);
    const before = await prisma.product.findUniqueOrThrow({ where: { id } });
    if (data.code !== before.code && (await prisma.product.findUnique({ where: { code: data.code } }))) throw new Error(`Kode ${data.code} sudah dipakai.`);
    const after = await prisma.$transaction(async (tx) => {
      const after = await tx.product.update({ where: { id }, data });
      if (before.price !== after.price) {
        await audit(actor, "PRODUCT_PRICE_CHANGED", "product", id, { price: before.price }, { price: after.price }, tx);
      }
      if (Number(before.commissionPercent) !== Number(after.commissionPercent) || before.commissionBase !== after.commissionBase) {
        await audit(actor, "COMMISSION_RATE_CHANGED", "product", id,
          { commissionPercent: Number(before.commissionPercent), commissionBase: before.commissionBase },
          { commissionPercent: Number(after.commissionPercent), commissionBase: after.commissionBase }, tx);
      }
      await audit(actor, "PRODUCT_UPDATED", "product", id, before, after, tx);
      return after;
    });
    return { ok: true, message: `Program ${after.code} disimpan.` };
  } catch (e) { return fail(e); }
}

/** PROD-003/004 */
export async function toggleProductStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("product", "update");
    const id = toInt(fd.get("id"));
    const before = await prisma.product.findUniqueOrThrow({ where: { id } });
    const status = before.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    await prisma.product.update({ where: { id }, data: { status } });
    await audit(actor, status === "ACTIVE" ? "PRODUCT_ACTIVATED" : "PRODUCT_DEACTIVATED", "product", id, { status: before.status }, { status });
    return { ok: true, message: status === "ACTIVE" ? "Program diaktifkan." : "Program dinonaktifkan." };
  } catch (e) { return fail(e); }
}
