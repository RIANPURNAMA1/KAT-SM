"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Input } from "@/components/ui";
import { createEventLink } from "@/app/member/link-actions";

export function EventLinkForm({ eventId }: { eventId: number }) {
  const t = useTranslations("events.linkForm");
  return (
    <ActionForm action={createEventLink} resetOnSuccess className="space-y-2">
      <input type="hidden" name="eventId" value={eventId} />
      <div className="flex gap-2">
        <Input name="label" required maxLength={80} placeholder={t("placeholder")} />
        <SubmitButton pendingText={t("creating")}>{t("create")}</SubmitButton>
      </div>
    </ActionForm>
  );
}
