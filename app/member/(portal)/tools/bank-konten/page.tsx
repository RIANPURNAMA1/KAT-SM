import Link from "next/link";
import { ArrowLeft, Send } from "lucide-react";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("tools");
  return { title: t("contentBank.metaTitle") };
}

export default async function BankKontenPage() {
  const t = await getTranslations("tools");
  const row = await prisma.setting.findUnique({ where: { key: "content_bank_telegram_url" } });
  const url = row && /^https?:\/\//i.test(row.value.trim()) ? row.value.trim() : "";
  return (
    <div className="space-y-5">
      <Link href="/member/tools" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> {t("home.title")}</Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{t("contentBank.title")}</h1>
        <p className="text-sm text-slate-500">{t("contentBank.subtitle")}</p>
      </div>
      <Card className="flex flex-wrap items-center gap-3 p-4">
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-md bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500"><Send className="h-4 w-4" /> {t("contentBank.open")}</a>
        ) : <p className="text-sm text-slate-500">{t("contentBank.notSet")}</p>}
      </Card>
    </div>
  );
}
