import { prisma } from "../db";

const DEFAULTS: [string, string][] = [
  ["SEMINAR_OFFLINE", "Seminar Offline"], ["WEBINAR", "Webinar"], ["WORKSHOP", "Workshop"],
  ["BUSINESS_PRESENTATION", "Business Presentation"], ["NETWORKING", "Networking Event"], ["OTHER", "Event Lainnya"],
];

/** Daftar kategori (urut). Pertama kali kosong → diisi kategori bawaan. */
export async function listEventCategories(opts: { activeOnly?: boolean } = {}) {
  if ((await prisma.eventCategoryItem.count()) === 0) {
    await prisma.eventCategoryItem.createMany({ data: DEFAULTS.map(([key, label], i) => ({ key, label, sortOrder: i + 1 })), skipDuplicates: true });
  }
  return prisma.eventCategoryItem.findMany({ where: opts.activeOnly ? { isActive: true } : undefined, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
}

/** Peta key → label (semua kategori, termasuk nonaktif, agar event lama tetap tampil benar). */
export async function categoryLabels(): Promise<Record<string, string>> {
  const rows = await listEventCategories();
  const m: Record<string, string> = {};
  for (const r of rows) m[r.key] = r.label;
  return new Proxy(m, { get: (t, k) => (typeof k === "string" ? t[k] ?? k.replace(/_/g, " ") : undefined) });
}
