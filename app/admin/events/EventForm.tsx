import type { Event } from "@prisma/client";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, Input, Select, Textarea } from "@/components/ui";
import { toLocalInput } from "@/lib/format";
import { listEventCategories } from "@/lib/services/event-category";
import { saveEvent } from "./actions";
import { fieldsOf } from "@/lib/event-form";
import { FormBuilder } from "./FormBuilder";
import { PriceFields, type TicketDraft } from "./PriceFields";

export async function EventForm({ event, tickets = [] }: { event?: Event; tickets?: TicketDraft[] }) {
  const cats = await listEventCategories({ activeOnly: true });
  if (event && !cats.some((c) => c.key === event.category)) cats.push({ id: 0, key: event.category, label: event.category.replace(/_/g, " "), sortOrder: 99, isActive: false, createdAt: new Date() });
  return (
    <Card className="p-6">
      <ActionForm action={saveEvent} redirectTo={event ? `/admin/events/${event.id}` : "/admin/events"} className="space-y-5">
        {event && <input type="hidden" name="id" value={event.id} />}
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nama event" required className="md:col-span-2">
            <Input name="name" defaultValue={event?.name} required minLength={3} placeholder="Seminar Bisnis di Korea — Bandung" />
          </Field>
          <Field label="Slug URL" hint="Kosongkan untuk dibuat otomatis dari nama event.">
            <Input name="slug" defaultValue={event?.slug} placeholder="seminar-bdk-bandung" />
          </Field>
          <Field label="Kategori" required>
            <Select name="category" defaultValue={event?.category ?? cats[0]?.key}>
              {cats.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </Select>
          </Field>
          <Field label="Mulai (WIB)" required>
            <Input type="datetime-local" name="startAt" defaultValue={toLocalInput(event?.startAt)} required />
          </Field>
          <Field label="Selesai (WIB)">
            <Input type="datetime-local" name="endAt" defaultValue={toLocalInput(event?.endAt)} />
          </Field>
          <Field label="Lokasi / Platform" hint="Alamat venue atau nama platform online (Zoom, YouTube, dsb).">
            <Input name="location" defaultValue={event?.location ?? ""} />
          </Field>
          <Field label="Link grup WhatsApp peserta" hint="Muncul sebagai pop up & tombol &quot;Gabung grup&quot; setelah peserta mengirim bukti pembayaran. Kosong = memakai link grup umum di Pengaturan." className="sm:col-span-2">
            <Input name="groupUrl" type="url" defaultValue={event?.groupUrl ?? ""} placeholder="https://chat.whatsapp.com/..." />
          </Field>
          <Field label="Kapasitas" hint="0 = tidak dibatasi.">
            <Input type="number" min={0} name="capacity" defaultValue={event?.capacity ?? 0} />
          </Field>
          <Field label="Buka pembelian sisa tiket (H-)" hint="Affiliate baru bisa membeli sisa tiket affiliate lain mulai H-sekian sebelum acara dimulai. Contoh 3 = dibuka 3 hari sebelum acara. 0 = selalu dibuka.">
            <Input type="number" min={0} max={365} name="poolOpenDaysBefore" defaultValue={event?.poolOpenDaysBefore ?? 3} />
          </Field>
          <PriceFields isPaid={event?.isPaid ?? false} tickets={tickets} capacity={event?.capacity ?? 0} />
          <FormBuilder initial={fieldsOf(event?.formConfig)} />
          <Field label="Deskripsi" className="md:col-span-2">
            <Textarea name="description" rows={5} defaultValue={event?.description ?? ""} />
          </Field>
          <Field label="Banner" hint="JPG/PNG/WEBP, maks 4MB." className="md:col-span-2">
            <div className="flex items-center gap-4">
              {event?.bannerUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={event.bannerUrl} alt="Banner" className="h-16 w-28 rounded-lg object-cover ring-1 ring-slate-200" />
              )}
              <input type="file" name="banner" accept="image/*" className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-600" />
            </div>
          </Field>
        </div>
        <div className="flex justify-end">
          <SubmitButton>{event ? "Simpan perubahan" : "Buat event"}</SubmitButton>
        </div>
      </ActionForm>
    </Card>
  );
}
