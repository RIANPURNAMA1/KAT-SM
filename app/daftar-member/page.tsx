import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/i18n/LanguageSwitcher";
import { prisma } from "@/lib/db";
import { RegisterForm } from "./RegisterForm";

export async function generateMetadata() {
  const t = await getTranslations("auth.register");
  return { title: t("metaTitle") };
}
export const dynamic = "force-dynamic";

export default async function DaftarAffiliatePage() {
  const t = await getTranslations("auth.register");
  const b = (c: React.ReactNode) => <b className="font-semibold text-slate-800">{c}</b>;
  const terms = (await prisma.setting.findUnique({ where: { key: "affiliate_terms" } }))?.value
    ?? t("defaultTerms");
  return (
    <NextIntlClientProvider>
    <div className="min-h-screen px-4 py-10">
      <div className="mx-auto w-full max-w-xl">
        <div className="mb-3 flex justify-end"><LanguageToggle /></div>
        <div className="mb-6 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-katsm/5-login.png" alt="Sukses Mendunia — Digital Support System" width={959} height={274} className="h-[60px] w-auto max-w-full" />
        </div>
        <div className="overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-[0_24px_60px_-28px_rgba(1,50,90,.35)]">
          <div className="h-1.5 bg-gradient-to-r from-primary via-brand-400 to-sky-300" />
          <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t("title")}</h1>
          <div className="mt-3 space-y-3 text-[13px] leading-relaxed text-slate-600">
            <p>{t.rich("intro1", { b })}</p>
            <p>{t.rich("intro2", { b })}</p>
            <p className="rounded-xl border border-slate-200/70 bg-slate-50 px-3.5 py-3 text-xs text-slate-500">{t.rich("intro3", { b: (c) => <b className="font-semibold text-slate-700">{c}</b> })}</p>
          </div>
          <div className="mt-7"><RegisterForm terms={terms} /></div>
          </div>
        </div>
        <p className="mt-6 whitespace-nowrap text-center text-slate-400" style={{ fontSize: "clamp(8.5px, 2.6vw, 12px)" }}>© {new Date().getFullYear()} DSS SM · Digital Support System - Member Sukses Mendunia</p>
      </div>
    </div>
    </NextIntlClientProvider>
  );
}
