"use client";

import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import type { ActionState } from "@/lib/action";

export function LeadForm({ action, landingPageId, refCode, showEmail, showCity, ctaText, disabled, accent = "bg-brand-500 hover:bg-brand-600" }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  landingPageId: number; refCode: string; showEmail: boolean; showCity: boolean; ctaText: string; disabled?: boolean; accent?: string;
}) {
  return (
    <ActionForm action={action} className="space-y-3.5">
      <input type="hidden" name="landingPageId" value={landingPageId} />
      <input type="hidden" name="ref" value={refCode} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <Field label="Nama lengkap" required><Input name="name" required minLength={2} placeholder="Nama sesuai KTP" /></Field>
      <Field label="Nomor WhatsApp" required><Input name="whatsapp" required inputMode="tel" placeholder="08xxxxxxxxxx" /></Field>
      {showEmail && <Field label="Email"><Input name="email" type="email" placeholder="nama@email.com" /></Field>}
      {showCity && <Field label="Kota / Kabupaten"><Input name="city" placeholder="Kota domisili" /></Field>}
      <label className="flex items-start gap-2 text-xs text-slate-500">
        <input type="checkbox" name="agree" required className="mt-0.5" /> Saya menyetujui syarat &amp; ketentuan serta bersedia dihubungi melalui WhatsApp.
      </label>
      <SubmitButton size="lg" className={`w-full ${accent}`} disabled={disabled} pendingText="Mengirim...">{ctaText}</SubmitButton>
      {disabled && <p className="text-center text-[11px] text-amber-600">Mode preview — formulir nonaktif sampai halaman dipublikasikan.</p>}
    </ActionForm>
  );
}
