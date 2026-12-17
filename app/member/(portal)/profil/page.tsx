import { redirect } from "next/navigation";
import { BadgeCheck, KeyRound, Mail, Phone, UserRound } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDate } from "@/lib/format";
import { Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { LogoutButton } from "@/components/affiliate/LogoutButton";
import { PhotoUploader } from "@/components/affiliate/PhotoUploader";
import { changeAffiliatePassword, updateAffiliateProfile } from "../../profile-actions";
import { getLocale, getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("profile");
  return { title: t("metaTitle") };
}
export const dynamic = "force-dynamic";

export default async function AffiliateProfilePage() {
  const me = await getCurrentAffiliate();
  if (!me || me.status !== "APPROVED") redirect("/member");
  const a = await prisma.affiliate.findUniqueOrThrow({ where: { id: me.id } });
  const t = await getTranslations("profile");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const initials = a.name.split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink md:text-[34px]">{t("title")}</h1>
        <p className="mt-1 text-[13px] text-ink-500 md:text-sm">{t("subtitle")}</p>
      </div>

      {/* Ringkasan akun */}
      <Card className="p-4 sm:p-5">
        <PhotoUploader photoUrl={a.photoUrl} initials={initials} />
        <div className="mt-5 grid gap-2.5 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {([
            [UserRound, t("summary.name"), a.name],
            [BadgeCheck, t("summary.code"), a.code ?? "-"],
            [Mail, t("summary.email"), a.email],
            [Phone, t("summary.whatsapp"), `+${a.whatsapp}`],
          ] as const).map(([Icon, k, v]) => (
            <div key={k} className="flex items-start gap-2.5 rounded-md bg-slate-50 px-3 py-2.5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0"><p className="text-[11px] text-ink-500">{k}</p><p className="truncate font-semibold text-ink">{v}</p></div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-500">{t("summary.joinedSince", { date: fmtDate(a.joinedAt ?? a.createdAt, locale) })}</p>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* Data diri */}
        <Card className="p-4 sm:p-5">
          <h2 className="text-[15px] font-semibold text-ink">{t("personal.title")}</h2>
          <p className="mt-0.5 text-xs text-ink-500">{t("personal.desc")}</p>
          <ActionForm action={updateAffiliateProfile} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("personal.fullName")} required className="sm:col-span-2"><Input name="name" defaultValue={a.name} required minLength={2} maxLength={150} /></Field>
              <Field label={t("personal.email")}><Input value={a.email} readOnly disabled /></Field>
              <Field label={t("personal.whatsapp")} required><Input name="whatsapp" defaultValue={a.whatsapp} required inputMode="tel" /></Field>
              <Field label={t("personal.gender")}>
                <Select name="gender" defaultValue={a.gender ?? ""}>
                  <option value="">{t("personal.pick")}</option><option value="L">{t("personal.male")}</option><option value="P">{t("personal.female")}</option>
                </Select>
              </Field>
              <Field label={t("personal.birthDate")}><Input type="date" name="birthDate" defaultValue={a.birthDate ? a.birthDate.toISOString().slice(0, 10) : ""} /></Field>
              <Field label={t("personal.addressId")} className="sm:col-span-2"><Textarea name="address" defaultValue={a.address ?? ""} maxLength={500} className="min-h-[70px]" /></Field>
              <Field label={t("personal.city")}><Input name="city" defaultValue={a.city ?? ""} /></Field>
              <Field label={t("personal.province")}><Input name="province" defaultValue={a.province ?? ""} /></Field>
              <Field label={t("personal.addressKorea")} hint={t("personal.addressKoreaHint")} className="sm:col-span-2"><Textarea name="addressKorea" defaultValue={a.addressKorea ?? ""} maxLength={500} className="min-h-[70px]" /></Field>
              <Field label={t("personal.emergencyRelation")}>
                <Select name="emergencyRelation" defaultValue={a.emergencyRelation ?? ""}>
                  <option value="">{t("personal.pick")}</option><option value="Suami">{t("personal.relations.Suami")}</option><option value="Istri">{t("personal.relations.Istri")}</option><option value="Kerabat">{t("personal.relations.Kerabat")}</option>
                </Select>
              </Field>
              <Field label={t("personal.emergencyPhone")}><Input name="emergencyPhone" defaultValue={a.emergencyPhone ?? ""} inputMode="tel" /></Field>
              <Field label={t("personal.enagicId")} hint={t("personal.optional")}><Input name="enagicId" defaultValue={a.enagicId ?? ""} /></Field>
              <Field label={t("personal.sponsor")} hint={t("personal.optional")}><Input name="sponsor" defaultValue={a.sponsor ?? ""} /></Field>
            </div>
            <SubmitButton pendingText={tc("saving")}>{t("personal.submit")}</SubmitButton>
          </ActionForm>
        </Card>

        {/* Keamanan */}
        <Card className="h-fit p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><KeyRound className="h-4 w-4 text-primary" /> {t("password.title")}</h2>
          <p className="mt-0.5 text-xs text-ink-500">{t("password.desc")}</p>
          <ActionForm action={changeAffiliatePassword} resetOnSuccess className="mt-4 space-y-3.5">
            <Field label={t("password.current")}><Input type="password" name="current" required autoComplete="current-password" /></Field>
            <Field label={t("password.new")} hint={t("password.newHint")}><Input type="password" name="password" minLength={8} required autoComplete="new-password" /></Field>
            <Field label={t("password.repeat")}><Input type="password" name="password2" minLength={8} required autoComplete="new-password" /></Field>
            <SubmitButton pendingText={tc("saving")}>{t("password.submit")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>

      <LogoutButton />
    </div>
  );
}
