"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fail, type ActionState } from "@/lib/action";

async function approved() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") throw new Error("Akun belum disetujui.");
  return aff;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** Buat link promosi bernama (mis. "Facebook") untuk program yang sudah diambil. */
export async function createPromoLink(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await approved();
    const productId = Number(fd.get("productId"));
    const label = String(fd.get("label") ?? "").trim();
    if (label.length < 2 || label.length > 80) throw new Error("Nama link 2–80 karakter, mis. Facebook.");
    const source = slug(label);
    if (!source) throw new Error("Nama link harus berisi huruf atau angka.");
    const joined = await prisma.affiliateProduct.findFirst({ where: { affiliateId: aff.id, productId, product: { status: "ACTIVE" } } });
    if (!joined) throw new Error("Ambil program ini dulu untuk membuat link promosi.");
    if ((await prisma.affiliateLink.count({ where: { affiliateId: aff.id, productId } })) >= 30) throw new Error("Maksimal 30 link per program.");
    const dup = await prisma.affiliateLink.findUnique({ where: { affiliateId_productId_source: { affiliateId: aff.id, productId, source } } });
    if (dup) throw new Error("Nama link tersebut sudah ada.");
    await prisma.affiliateLink.create({ data: { affiliateId: aff.id, productId, label, source } });
    revalidatePath("/affiliate/program", "layout");
    return { ok: true, message: "Link dibuat." };
  } catch (e) { return fail(e); }
}

export async function deletePromoLink(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await approved();
    await prisma.affiliateLink.deleteMany({ where: { id: Number(fd.get("id")), affiliateId: aff.id } });
    revalidatePath("/affiliate/program", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}

/** Buat link promosi bernama (mis. "Instagram") untuk satu event. */
export async function createEventLink(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await approved();
    const eventId = Number(fd.get("eventId"));
    const label = String(fd.get("label") ?? "").trim();
    if (label.length < 2 || label.length > 80) throw new Error("Nama link 2–80 karakter, mis. Instagram.");
    const source = slug(label);
    if (!source) throw new Error("Nama link harus berisi huruf atau angka.");
    const event = await prisma.event.findFirst({ where: { id: eventId, status: "PUBLISHED" }, select: { id: true } });
    if (!event) throw new Error("Event tidak ditemukan.");
    if ((await prisma.eventLink.count({ where: { affiliateId: aff.id, eventId } })) >= 30) throw new Error("Maksimal 30 link per event.");
    const dup = await prisma.eventLink.findUnique({ where: { affiliateId_eventId_source: { affiliateId: aff.id, eventId, source } } });
    if (dup) throw new Error("Nama link tersebut sudah ada.");
    await prisma.eventLink.create({ data: { affiliateId: aff.id, eventId, label, source } });
    revalidatePath("/affiliate/events", "layout");
    return { ok: true, message: "Link dibuat." };
  } catch (e) { return fail(e); }
}

export async function deleteEventLink(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const aff = await approved();
    await prisma.eventLink.deleteMany({ where: { id: Number(fd.get("id")), affiliateId: aff.id } });
    revalidatePath("/affiliate/events", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}
