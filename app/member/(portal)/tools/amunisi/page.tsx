import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";
import { PromoMaterialList } from "@/components/affiliate/PromoMaterialList";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("tools");
  return { title: t("promoKit.metaTitle") };
}
export const dynamic = "force-dynamic";

export default async function AmunisiPage() {
  const t = await getTranslations("tools");
  const rows = await prisma.promoMaterial.findMany({
    where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { product: { select: { id: true, name: true, code: true } }, event: { select: { id: true, name: true } } },
  });
  // Kelompokkan: per program, per event, lalu materi umum.
  type Row = (typeof rows)[number];
  const groups = new Map<string, { key: string; type: "Program" | "Event" | "Umum"; name: string; items: Row[] }>();
  for (const r of rows) {
    const g = r.product ? { key: `p${r.product.id}`, type: "Program" as const, name: r.product.name }
      : r.event ? { key: `e${r.event.id}`, type: "Event" as const, name: r.event.name }
      : { key: "umum", type: "Umum" as const, name: t("promoKit.generalMaterials") };
    if (!groups.has(g.key)) groups.set(g.key, { ...g, items: [] });
    groups.get(g.key)!.items.push(r);
  }
  const order = { Program: 0, Event: 1, Umum: 2 };
  const list = [...groups.values()].sort((a, b) => order[a.type] - order[b.type] || a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <Link href="/member/tools" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> {t("home.title")}</Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{t("promoKit.title")}</h1>
        <p className="text-sm text-slate-500">{t("promoKit.subtitle")}</p>
      </div>

      {list.length === 0 && <Card className="p-4 text-center text-xs text-slate-500">{t("promoKit.empty")}</Card>}

      {list.length > 1 && (
        <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label={t("promoKit.jumpTo")}>
          {list.map((g) => (
            <a key={g.key} href={`#${g.key}`} className="shrink-0 whitespace-nowrap rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-slate-300">{g.name}<span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">{g.items.length}</span></a>
          ))}
        </nav>
      )}

      {list.map((g) => {
        return (
          <section key={g.key} id={g.key} className="scroll-mt-20 space-y-3">
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${g.type === "Program" ? "bg-sky-50 text-sky-700" : g.type === "Event" ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-600"}`}>{t(`promoKit.groupType.${g.type}`)}</span>
              <h2 className="text-base font-semibold text-slate-900">{g.name}</h2>
            </div>

            <PromoMaterialList rows={g.items} />
          </section>
        );
      })}
    </div>
  );
}
