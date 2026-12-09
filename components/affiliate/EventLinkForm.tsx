"use client";

import { ActionForm, SubmitButton } from "@/components/forms";
import { Input } from "@/components/ui";
import { createEventLink } from "@/app/affiliate/link-actions";

export function EventLinkForm({ eventId }: { eventId: number }) {
  return (
    <ActionForm action={createEventLink} resetOnSuccess className="space-y-2">
      <input type="hidden" name="eventId" value={eventId} />
      <div className="flex gap-2">
        <Input name="label" required maxLength={80} placeholder="Nama link, mis. Facebook, Instagram, TikTok" />
        <SubmitButton pendingText="Membuat...">Buat link</SubmitButton>
      </div>
    </ActionForm>
  );
}
