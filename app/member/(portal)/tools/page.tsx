import Link from "next/link";
import { FolderOpen, Sparkles } from "lucide-react";
import { Card } from "@/components/ui";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("tools");
  return { title: t("home.metaTitle") };
}

const ITEMS = [
  { href: "/member/tools/bank-konten", icon: FolderOpen, key: "contentBank" },
  { href: "/member/tools/amunisi", icon: Sparkles, key: "promoKit" },
];

export default async function ToolsHome() {
  const t = await getTranslations("tools");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{t("home.title")}</h1>
        <p className="text-sm text-slate-500">{t("home.subtitle")}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {ITEMS.map((i) => (
          <Link key={i.href} href={i.href}>
            <Card className="flex h-full items-start gap-3 p-4 transition hover:shadow-soft">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><i.icon className="h-5 w-5" /></span>
              <div><p className="text-[15px] font-semibold text-slate-900">{t(`home.${i.key}.title`)}</p><p className="mt-0.5 text-xs text-slate-500">{t(`home.${i.key}.text`)}</p></div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
