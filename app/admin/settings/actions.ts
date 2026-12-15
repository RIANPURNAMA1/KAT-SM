"use server";

import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";

const EDITABLE_KEYS = ["company_name", "cs_whatsapp", "bank_accounts", "payment_instructions", "affiliate_terms", "buyer_group_url", "ticket_expiry_policy", "affiliate_group_url", "affiliate_materials_url", "affiliate_eform_url", "affiliate_rank_url", "content_bank_telegram_url", "video_upload_enabled", "video_max_mb", "video_allowed_types", "payment_unique_code_enabled", "payment_unique_code_digits"] as const;
import { ALL_VIDEO_EXTS, VIDEO_ABS_MAX_MB } from "@/lib/video-settings";
import { revalidatePath } from "next/cache";
import { fromLocalInput } from "@/lib/format";
import { MAINTENANCE_KEYS } from "@/lib/maintenance";

const EXPIRY = ["FORFEIT", "RETURN_TO_CENTRAL"];

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("setting", "update");
    const current = Object.fromEntries((await prisma.setting.findMany({ where: { key: { in: [...EDITABLE_KEYS] } } })).map((s) => [s.key, s.value]));
    const before: Record<string, string> = {};
    const after: Record<string, string> = {};
    for (const key of EDITABLE_KEYS) {
      let value = String(fd.get(key) ?? "").trim();
      if (key === "video_upload_enabled" || key === "payment_unique_code_enabled") value = fd.get(key) === "on" ? "1" : "0";
      if (key === "payment_unique_code_digits" && !["1", "2", "3"].includes(value)) throw new Error("Jumlah digit kode unik harus 1, 2, atau 3.");
      if (key === "video_allowed_types") {
        const exts = fd.getAll(key).map(String).filter((x) => ALL_VIDEO_EXTS.includes(x));
        if (!exts.length) throw new Error("Pilih minimal satu format video.");
        value = exts.join(",");
      }
      if (key === "video_max_mb") {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1 || n > VIDEO_ABS_MAX_MB) throw new Error(`Ukuran maksimal video harus 1–${VIDEO_ABS_MAX_MB} MB.`);
      }
      if (key === "company_name" && !value) throw new Error("Nama perusahaan wajib diisi.");
      if (key === "ticket_expiry_policy" && !EXPIRY.includes(value)) throw new Error("Kebijakan tiket kedaluwarsa tidak valid.");
      if ((key === "affiliate_group_url" || key === "affiliate_materials_url" || key === "affiliate_eform_url" || key === "affiliate_rank_url" || key === "content_bank_telegram_url") && value && !/^https?:\/\//i.test(value)) throw new Error("Link harus diawali http:// atau https://.");
      if (value.length > 5000) throw new Error(`Isi ${key} terlalu panjang.`);
      if ((current[key] ?? "") !== value) {
        before[key] = current[key] ?? "";
        after[key] = value;
        await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
      }
    }
    if (Object.keys(after).length === 0) return { ok: true, message: "Tidak ada perubahan." };
    await audit(actor, "SETTING_CHANGED", "setting", `${Object.keys(after).length} pengaturan`, before, after);
    return { ok: true, message: "Pengaturan disimpan." };
  } catch (e) {
    return fail(e);
  }
}

/** Mode maintenance Member Area: member tidak bisa masuk, admin tetap bisa. */
export async function saveMaintenance(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("setting", "update");
    const until = String(fd.get("maintenance_until") ?? "").trim();
    const untilDate = until ? fromLocalInput(until) : null;
    if (until && !untilDate) throw new Error("Perkiraan selesai tidak valid.");
    const next: Record<(typeof MAINTENANCE_KEYS)[number], string> = {
      maintenance_enabled: fd.get("maintenance_enabled") === "on" ? "1" : "0",
      maintenance_title: String(fd.get("maintenance_title") ?? "").trim().slice(0, 150),
      maintenance_message: String(fd.get("maintenance_message") ?? "").trim().slice(0, 2000),
      maintenance_until: untilDate ? untilDate.toISOString() : "",
    };
    const current = Object.fromEntries((await prisma.setting.findMany({ where: { key: { in: [...MAINTENANCE_KEYS] } } })).map((s) => [s.key, s.value]));
    const before: Record<string, string> = {};
    const after: Record<string, string> = {};
    for (const key of MAINTENANCE_KEYS) {
      const value = next[key];
      if ((current[key] ?? "") === value) continue;
      before[key] = current[key] ?? "";
      after[key] = value;
      await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
    }
    if (Object.keys(after).length === 0) return { ok: true, message: "Tidak ada perubahan." };
    await audit(actor, "MAINTENANCE_CHANGED", "setting", "maintenance", before, after);
    revalidatePath("/", "layout");
    return { ok: true, message: next.maintenance_enabled === "1" ? "Mode maintenance AKTIF — member tidak bisa mengakses Member Area." : "Mode maintenance dimatikan — Member Area kembali bisa diakses." };
  } catch (e) {
    return fail(e);
  }
}
