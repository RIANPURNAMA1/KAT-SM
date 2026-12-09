import { prisma } from "@/lib/db";

/** Nomor WhatsApp CS (format 62...). Pengaturan "cs_whatsapp"; cadangan: nomor admin pertama di notifikasi WA. */
export async function getCsWhatsapp() {
  const rows = await prisma.setting.findMany({ where: { key: { in: ["cs_whatsapp", "wa_notif_numbers", "company_name"] } } });
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const raw = m.cs_whatsapp || (m.wa_notif_numbers ?? "").split(/[\n,;]+/)[0] || "";
  return { wa: raw.replace(/\D/g, "").replace(/^0/, "62"), company: m.company_name || "KAT SM" };
}
