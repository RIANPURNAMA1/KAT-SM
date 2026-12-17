import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Bell, ChevronRight, Globe, KeyRound, UserRound } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { Card } from "@/components/ui";
import { NotifPendaftarSettings } from "@/components/affiliate/NotifPendaftarSettings";
import { LanguageOptions } from "@/components/i18n/LanguageSwitcher";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

export default async function MemberSettingsPage() {
  const me = await getCurrentAffiliate();
  if (!me || me.status !== "APPROVED") redirect("/member");
  const t = await getTranslations("settings");
  const a = await prisma.affiliate.findUniqueOrThrow({
    where: { id: me.id },
    select: { whatsapp: true, waNotifPendaftar: true, waNotifNonaktif: true },
  });
  const judul = "flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-ink-500";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink md:text-[34px]">{t("title")}</h1>
        <p className="mt-1 text-[13px] text-ink-500 md:text-sm">{t("subtitle")}</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="space-y-2">
          <h2 className={judul}><Bell className="h-4 w-4" /> {t("notifSection")}</h2>
          <Card className="overflow-hidden p-0">
            <NotifPendaftarSettings
              aktifAwal={a.waNotifPendaftar}
              nonaktifAwal={a.waNotifNonaktif ? a.waNotifNonaktif.split(",") : []}
              whatsapp={a.whatsapp}
            />
          </Card>
          <p className="px-1 text-xs text-ink-500">
            {t.rich("waTargetNote", {
              link: (c) => <Link href="/member/profil" className="font-medium text-primary hover:underline">{c}</Link>,
            })}
          </p>
        </section>

        <div className="space-y-5">
          <section className="space-y-2">
            <h2 className={judul}><Globe className="h-4 w-4" /> {t("languageSection")}</h2>
            <Card className="overflow-hidden p-0">
              <LanguageOptions />
            </Card>
            <p className="px-1 text-xs text-ink-500">{t("languageHint")}</p>
          </section>

          <section className="space-y-2">
            <h2 className={judul}><UserRound className="h-4 w-4" /> {t("accountSection")}</h2>
            <Card className="divide-y divide-slate-100 overflow-hidden p-0">
              {[
                { icon: UserRound, judul: t("personalData"), ket: t("personalDataHint") },
                { icon: KeyRound, judul: t("changePassword"), ket: t("changePasswordHint") },
              ].map((r) => (
                <Link key={r.judul} href="/member/profil" className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5">
                  <r.icon className="h-4 w-4 shrink-0 text-ink-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{r.judul}</p>
                    <p className="text-xs text-ink-500">{r.ket}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </Link>
              ))}
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
}
