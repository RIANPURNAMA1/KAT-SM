"use server";

import { FollowUpStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { registerLead, FOLLOW_UP_LABEL } from "@/lib/services/lead";
import { optStr, str, toInt } from "@/lib/utils";

/** LEAD-005 */
export async function updateFollowUpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("lead", "update");
    const id = toInt(fd.get("id"));
    const status = str(fd.get("status")) as FollowUpStatus;
    if (!(status in FOLLOW_UP_LABEL)) throw new Error("Status tidak valid.");
    const before = await prisma.lead.findUniqueOrThrow({ where: { id } });
    if (before.followUpStatus === status) return { ok: true, message: "Status tidak berubah." };
    await prisma.$transaction(async (tx) => {
      await tx.lead.update({ where: { id }, data: { followUpStatus: status } });
      await tx.leadActivity.create({
        data: { leadId: id, type: "STATUS_CHANGED", note: `Status follow-up: ${FOLLOW_UP_LABEL[before.followUpStatus]} → ${FOLLOW_UP_LABEL[status]}`, actorName: admin.name },
      });
      await audit(admin, "LEAD_STATUS_CHANGED", "lead", id, { followUpStatus: before.followUpStatus }, { followUpStatus: status }, tx);
    });
    return { ok: true, message: "Status follow-up diperbarui." };
  } catch (e) {
    return fail(e);
  }
}

/** LEAD-006 */
export async function addLeadNoteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("lead", "update");
    const id = toInt(fd.get("id"));
    const note = str(fd.get("note"));
    if (!note) throw new Error("Catatan tidak boleh kosong.");
    await prisma.leadActivity.create({ data: { leadId: id, type: "NOTE", note: note.slice(0, 2000), actorName: admin.name } });
    return { ok: true, message: "Catatan ditambahkan." };
  } catch (e) {
    return fail(e);
  }
}

export async function updateLeadNotesAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("lead", "update");
    const id = toInt(fd.get("id"));
    const notes = optStr(fd.get("notes"));
    const before = await prisma.lead.findUniqueOrThrow({ where: { id } });
    await prisma.lead.update({ where: { id }, data: { notes } });
    await audit(admin, "LEAD_UPDATED", "lead", id, { notes: before.notes }, { notes });
    return { ok: true, message: "Catatan admin disimpan." };
  } catch (e) {
    return fail(e);
  }
}

/** Tambah lead manual (source MANUAL). */
export async function createLeadAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("lead", "create");
    const productId = toInt(fd.get("productId"));
    const name = str(fd.get("name"));
    const whatsapp = str(fd.get("whatsapp"));
    if (!productId || !name || !whatsapp) throw new Error("Produk, nama, dan nomor WhatsApp wajib diisi.");
    const createOrder = fd.get("createOrder") === "on";
    const { lead, order, isNew } = await registerLead({
      productId,
      name,
      whatsapp,
      email: optStr(fd.get("email")),
      city: optStr(fd.get("city")),
      referralCode: optStr(fd.get("referralCode")),
      source: "MANUAL",
      createOrder,
    });
    await audit(admin, isNew ? "LEAD_CREATED" : "LEAD_MERGED", "lead", lead.id, null, { lead: lead.id, order: order?.orderNo ?? null });
    return {
      ok: true,
      message: isNew
        ? `Lead ditambahkan${order ? `, order ${order.orderNo} dibuat` : ""}.`
        : `Nomor WA sudah terdaftar untuk produk ini — data digabung ke lead #${lead.id}.`,
    };
  } catch (e) {
    return fail(e);
  }
}
