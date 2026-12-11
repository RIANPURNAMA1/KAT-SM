"use client";

import { ActionForm, SubmitButton } from "@/components/forms";
import { Input } from "@/components/ui";
import { createPromoLink } from "../../../link-actions";

export function LinkForm({ productId }: { productId: number }) {
  return (
    <ActionForm action={createPromoLink} resetOnSuccess className="space-y-2">
      <input type="hidden" name="productId" value={productId} />
      <div className="flex gap-2">
        <Input name="label" required maxLength={80} placeholder="Nama link, mis. Facebook, Instagram, TikTok" />
        <SubmitButton pendingText="Membuat...">Buat link</SubmitButton>
      </div>
    </ActionForm>
  );
}
