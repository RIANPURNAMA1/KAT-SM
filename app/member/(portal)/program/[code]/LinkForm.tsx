"use client";

import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Input } from "@/components/ui";
import { createPromoLink } from "../../../link-actions";

export function LinkForm({ productId }: { productId: number }) {
  const t = useTranslations("program");
  return (
    <ActionForm action={createPromoLink} resetOnSuccess className="space-y-2">
      <input type="hidden" name="productId" value={productId} />
      <div className="flex gap-2">
        <Input name="label" required maxLength={80} placeholder={t("linkForm.placeholder")} />
        <SubmitButton pendingText={t("linkForm.creating")}>{t("linkForm.create")}</SubmitButton>
      </div>
    </ActionForm>
  );
}
