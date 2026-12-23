import type { Event } from "@prisma/client";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, Input, Select, Textarea } from "@/components/ui";
import { toLocalInput } from "@/lib/format";
import { listEventCategories } from "@/lib/services/event-category";
import { saveEvent } from "./actions";
import { fieldsOf } from "@/lib/event-form";
import { FormBuilder } from "./FormBuilder";
import { BannerField } from "./BannerField";
import { PosterField } from "./PosterField";
import { PriceFields, type TicketDraft } from "./PriceFields";
import { PromoFields, type PromoDraft } from "./PromoFields";
import { prisma } from "@/lib/db";
import { can, getCurrentAdmin } from "@/lib/auth";

export async function EventForm({ event, tickets = [], direct = null }: { event?: Event; tickets?: TicketDraft[]; direct?: { price: number; strikePrice: number | null } | null }) {
  const cats = await listEventCategories({ activeOnly: true });
  // Amunisi Promosi event: hanya untuk admin yang boleh mengelola materi promosi (modul affiliate).
  const admin = await getCurrentAdmin();
  const canPromo = can(admin, "affiliate", event ? "update" : "create");
  const promos: PromoDraft[] = canPromo && event
    ? (await prisma.promoMaterial.findMany({ where: { eventId: event.id }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }))
        .map((m) => ({ key: `e${m.id}`, id: m.id, kind: m.kind === "VIDEO" ? "VIDEO" : "POSTER", title: m.title, url: m.url, caption: m.caption ?? "", description: m.description ?? "", isActive: m.isActive }))
    : [];
  const globalBank = canPromo ? (await prisma.setting.findUnique({ where: { key: "content_bank_telegram_url" } }))?.value ?? "" : "";
  if (event && !cats.some((c) => c.key === event.category)) cats.push({ id: 0, key: event.category, label: event.category.replace(/_/g, " "), sortOrder: 99, isActive: false, createdAt: new Date() });
  return (
    <Card className="p-6">
      <ActionForm action={saveEvent} redirectTo={event ? `/admin/events/${event.id}` : "/admin/events"} successModal={event ? "Berhasil disimpan" : "Event berhasil ditambahkan"} className="space-y-5">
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
          <Field label="Buka pembelian sisa tiket (H-)" hint="Member baru bisa membeli sisa tiket member lain mulai H-sekian sebelum acara dimulai. Contoh 3 = dibuka 3 hari sebelum acara. 0 = selalu dibuka.">
            <Input type="number" min={0} max={365} name="poolOpenDaysBefore" defaultValue={event?.poolOpenDaysBefore ?? 3} />
          </Field>
          <PriceFields isPaid={event?.isPaid ?? false} tickets={tickets} capacity={event?.capacity ?? 0} freeStrikePrice={event?.strikePrice ?? null} direct={direct} />
          <FormBuilder initial={fieldsOf(event?.formConfig)} />
          <Field label="Deskripsi" className="md:col-span-2">
            <Textarea name="description" rows={5} defaultValue={event?.description ?? ""} />
          </Field>
          <Field label="Banner" hint="Gambar kartu event (dashboard & daftar event). JPG/PNG/WEBP, maks 4MB.">
            <BannerField currentUrl={event?.bannerUrl ?? null} />
          </Field>
          <Field label="Poster" hint="Tampil di halaman pendaftaran/tiket. Kosong = pakai banner. JPG/PNG/WEBP, maks 4MB.">
            <PosterField currentUrl={event?.posterUrl ?? null} />
          </Field>
          {canPromo && <PromoFields initial={promos} bankUrl={globalBank} />}
        </div>
        <div className="flex justify-end">
          <SubmitButton>{event ? "Simpan perubahan" : "Buat event"}</SubmitButton>
        </div>
      </ActionForm>
    </Card>
  );
}
