"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { str, toInt } from "@/lib/utils";

const done = () => { revalidatePath("/admin/events", "layout"); };

export async function createCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const label = str(fd.get("label")).slice(0, 100);
    if (label.length < 2) throw new Error("Nama kategori minimal 2 karakter.");
    const key = label.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60);
    if (!key) throw new Error("Nama kategori tidak valid.");
    if (await prisma.eventCategoryItem.findUnique({ where: { key } })) throw new Error("Kategori dengan nama itu sudah ada.");
    const max = await prisma.eventCategoryItem.aggregate({ _max: { sortOrder: true } });
    const c = await prisma.eventCategoryItem.create({ data: { key, label, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
    await audit(admin, "EVENT_CATEGORY_CREATED", "event", c.id, null, c);
    done();
    return { ok: true, message: "Kategori ditambahkan." };
  } catch (e) { return fail(e); }
}

export async function updateCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const label = str(fd.get("label")).slice(0, 100);
    if (label.length < 2) throw new Error("Nama kategori minimal 2 karakter.");
    const before = await prisma.eventCategoryItem.findUniqueOrThrow({ where: { id } });
    const after = await prisma.eventCategoryItem.update({ where: { id }, data: { label, sortOrder: toInt(fd.get("sortOrder")), isActive: str(fd.get("isActive")) === "1" } });
    await audit(admin, "EVENT_CATEGORY_UPDATED", "event", id, before, after);
    done();
    return { ok: true, message: "Kategori disimpan." };
  } catch (e) { return fail(e); }
}

export async function deleteCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    const id = toInt(fd.get("id"));
    const c = await prisma.eventCategoryItem.findUniqueOrThrow({ where: { id } });
    const used = await prisma.event.count({ where: { category: c.key } });
    if (used > 0) throw new Error(`Kategori dipakai ${used} event. Nonaktifkan saja, atau pindahkan event-nya dulu.`);
    await prisma.eventCategoryItem.delete({ where: { id } });
    await audit(admin, "EVENT_CATEGORY_DELETED", "event", id, c, null);
    done();
    return { ok: true, message: "Kategori dihapus." };
  } catch (e) { return fail(e); }
}
