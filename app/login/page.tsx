import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/i18n/LanguageSwitcher";
import { getCurrentAdmin } from "@/lib/auth";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "./LoginForm";

export async function generateMetadata() {
  const t = await getTranslations("auth.login");
  return { title: t("metaTitle") };
}
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const wantsAffiliate = next?.startsWith("/member");
  if (!wantsAffiliate && (await getCurrentAdmin())) redirect("/admin");
  if (await getCurrentAffiliate()) redirect("/member");
  if (await getCurrentAdmin()) redirect("/admin");
  const t = await getTranslations("auth.login");
  return (
    <NextIntlClientProvider>
    <AuthShell title={t("title")} subtitle={t("subtitle")} aside={<LanguageToggle />}>
      <LoginForm next={next ?? ""} />
    </AuthShell>
    </NextIntlClientProvider>
  );
}
