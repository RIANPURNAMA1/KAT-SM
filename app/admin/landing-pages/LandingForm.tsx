import type { LandingPage } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, CardHeader, Field, Input, Select, Textarea } from "@/components/ui";
import { LANDING_TEMPLATE_LABEL, parseContent } from "@/lib/services/landing";
import { saveLandingPage } from "./actions";

const fileCls = "text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-600";

export async function LandingForm({ page, defaultEventId }: { page?: LandingPage; defaultEventId?: number }) {
  const [products, events] = await Promise.all([
    prisma.product.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, code: true, status: true } }),
    prisma.event.findMany({ where: { status: { in: ["DRAFT", "PUBLISHED"] } }, orderBy: { startAt: "desc" }, select: { id: true, name: true } }),
  ]);
  const c = parseContent(page?.content);
  const template = page?.template ?? (defaultEventId ? "SEMINAR" : "BDK");

  return (
    <ActionForm action={saveLandingPage} className="space-y-5">
      {page && <input type="hidden" name="id" value={page.id} />}
      <Card>
        <CardHeader title="Pengaturan halaman" subtitle="Template BDK/AJS terhubung ke produk (form leads). Template seminar/webinar terhubung ke event (CTA beli tiket)." />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="Template" required>
            <Select name="template" defaultValue={template}>
              {Object.entries(LANDING_TEMPLATE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Judul halaman" required><Input name="title" defaultValue={page?.title} required minLength={3} /></Field>
          <Field label="Slug URL" hint="Halaman tampil di /p/{slug}. Kosongkan untuk otomatis.">
            <Input name="slug" defaultValue={page?.slug} placeholder="daftar-bdk" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Produk (BDK/AJS)">
              <Select name="productId" defaultValue={page?.productId ?? ""}>
                <option value="">—</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}{p.status !== "ACTIVE" ? " (nonaktif)" : ""}</option>)}
              </Select>
            </Field>
            <Field label="Event (seminar/webinar)">
              <Select name="eventId" defaultValue={page?.eventId ?? defaultEventId ?? ""}>
                <option value="">—</option>
                {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
            </Field>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Konten" />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <Field label="Headline" className="md:col-span-2"><Input name="headline" defaultValue={c.headline} placeholder="Wujudkan Bisnis Anda di Korea" /></Field>
          <Field label="Sub-headline" className="md:col-span-2"><Input name="subheadline" defaultValue={c.subheadline} /></Field>
          <Field label="Deskripsi" className="md:col-span-2"><Textarea name="description" rows={5} defaultValue={c.description} /></Field>
          <Field label="Keunggulan / benefit" hint="Satu poin per baris." className="md:col-span-2"><Textarea name="benefits" rows={4} defaultValue={c.benefits.join("\n")} /></Field>
          <Field label="Informasi harga" hint="Teks bebas, mis. 'Rp1.000.000 — sekali bayar'."><Input name="priceText" defaultValue={c.priceText} /></Field>
          <Field label="Jadwal" hint="Mis. 'Sabtu, 20 Des 2026 · 09.00 WIB'."><Input name="schedule" defaultValue={c.schedule} /></Field>
          <Field label="Teks tombol CTA"><Input name="ctaText" defaultValue={c.ctaText} /></Field>
          <Field label="Field formulir">
            <div className="flex h-10 items-center gap-5 text-sm text-slate-700">
              <span className="text-xs text-slate-400">Nama & WA selalu wajib</span>
              <label className="flex items-center gap-2"><input type="checkbox" name="showEmail" defaultChecked={c.showEmail} /> Email</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="showCity" defaultChecked={c.showCity} /> Kota</label>
            </div>
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Gambar" subtitle="JPG/PNG/WEBP, maks 4MB per file." />
        <div className="space-y-5 p-5">
          <Field label="Banner utama">
            <div className="flex flex-wrap items-center gap-4">
              {c.bannerUrl && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.bannerUrl} alt="Banner" className="h-20 w-36 rounded-lg object-cover ring-1 ring-slate-200" />
                  <label className="flex items-center gap-1.5 text-xs text-rose-600"><input type="checkbox" name="removeBanner" /> Hapus banner</label>
                </>
              )}
              <input type="file" name="banner" accept="image/*" className={fileCls} />
            </div>
          </Field>
          <Field label="Galeri gambar">
            {c.images.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-3">
                {c.images.map((u) => (
                  <label key={u} className="relative block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt="" className="h-20 w-28 rounded-lg object-cover ring-1 ring-slate-200" />
                    <span className="mt-1 flex items-center gap-1 text-[11px] text-rose-600"><input type="checkbox" name="removeImage" value={u} /> Hapus</span>
                  </label>
                ))}
              </div>
            )}
            <input type="file" name="images" accept="image/*" multiple className={fileCls} />
          </Field>
        </div>
      </Card>

      <div className="flex justify-end"><SubmitButton>{page ? "Simpan perubahan" : "Buat landing page"}</SubmitButton></div>
    </ActionForm>
  );
}
