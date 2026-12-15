import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth";

export const MAINTENANCE_KEYS = ["maintenance_enabled", "maintenance_title", "maintenance_message", "maintenance_until"] as const;

export const MAINTENANCE_DEFAULT = {
  title: "Sedang dalam perbaikan",
  message: "Kami sedang melakukan pemeliharaan sistem agar Member Area makin lancar dan nyaman dipakai. Silakan kembali lagi beberapa saat lagi. Terima kasih atas kesabarannya!",
};

export type Maintenance = { enabled: boolean; title: string; message: string; until: Date | null };

/** Status mode maintenance Member Area (disimpan di tabel setting). */
export const getMaintenance = cache(async (): Promise<Maintenance> => {
  const rows = await prisma.setting.findMany({ where: { key: { in: [...MAINTENANCE_KEYS] } } });
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const until = s.maintenance_until ? new Date(s.maintenance_until) : null;
  return {
    enabled: s.maintenance_enabled === "1",
    title: s.maintenance_title || MAINTENANCE_DEFAULT.title,
    message: s.maintenance_message || MAINTENANCE_DEFAULT.message,
    until: until && !Number.isNaN(until.getTime()) ? until : null,
  };
});

/** Member diblokir saat maintenance aktif; admin yang sedang login tetap bisa masuk Member Area. */
export const isMemberBlocked = cache(async () => {
  if (!(await getMaintenance()).enabled) return false;
  return !(await getCurrentAdmin());
});
