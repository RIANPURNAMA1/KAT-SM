import { prisma } from "@/lib/db";

/** Amunisi Promosi: tiap program punya satu link folder Google Drive, disimpan di tabel settings. */
export const driveKey = (productId: number) => `amunisi_drive_${productId}`;

export const isDriveUrl = (v: string) => /^https:\/\/(drive|docs)\.google\.com\//i.test(v);

export async function programDriveLinks() {
  const [products, settings] = await Promise.all([
    prisma.product.findMany({ where: { status: "ACTIVE" }, orderBy: { id: "asc" }, select: { id: true, name: true, code: true } }),
    prisma.setting.findMany({ where: { key: { startsWith: "amunisi_drive_" } } }),
  ]);
  const links = new Map(settings.map((s) => [s.key, s.value]));
  return products.map((p) => {
    const url = links.get(driveKey(p.id)) ?? "";
    // "BDK — Bisnis di Korea" → "Bisnis di Korea"
    return { id: p.id, code: p.code, name: p.name.replace(/^.*?\s+—\s+/, ""), url: isDriveUrl(url) ? url : "" };
  });
}
