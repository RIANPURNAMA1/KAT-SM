"use client";

import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, CardBody, CardHeader, Field, Input, Textarea } from "@/components/ui";
import { saveEmailSettingsAction, sendTestEmailAction } from "@/app/admin/settings/notif-actions";
import { AFF_EVENT_INFO, type AffEvent } from "@/lib/notif-template";

export type EmailForm = {
  enabled: boolean; host: string; port: number; secure: boolean; user: string; fromName: string; fromEmail: string; adminEmails: string[];
  hasPassword: boolean; templates: Record<AffEvent, { subject: string; message: string }>;
};

export function EmailSettingsForm({ s, editable }: { s: EmailForm; editable: boolean }) {
  const events = Object.keys(AFF_EVENT_INFO) as AffEvent[];
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Pengaturan Email (SMTP)" subtitle="Akun pengirim untuk email notifikasi ke affiliate. Password SMTP disimpan terenkripsi." />
        <CardBody>
          <ActionForm action={saveEmailSettingsAction} className="space-y-4">
            <fieldset disabled={!editable} className="space-y-4">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="h-4 w-4 rounded border-slate-300" />
                Aktifkan notifikasi email
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Host SMTP" hint="Contoh: smtp.gmail.com"><Input name="host" defaultValue={s.host} placeholder="smtp.example.com" /></Field>
                <Field label="Port" hint="587 (STARTTLS) atau 465 (SSL)"><Input name="port" type="number" defaultValue={s.port} /></Field>
                <Field label="Username SMTP"><Input name="user" defaultValue={s.user} autoComplete="off" /></Field>
                <Field label="Password SMTP" hint={s.hasPassword ? "Sudah tersimpan. Kosongkan bila tidak ingin mengubah." : "Belum diisi."}>
                  <Input name="password" type="password" autoComplete="new-password" placeholder={s.hasPassword ? "••••••••" : ""} />
                </Field>
                <Field label="Nama pengirim"><Input name="fromName" defaultValue={s.fromName} /></Field>
                <Field label="Email pengirim"><Input name="fromEmail" type="email" defaultValue={s.fromEmail} placeholder="noreply@domain.com" /></Field>
                <Field label="Email admin penerima notifikasi" hint="Dikabari saat pelanggan mengunggah bukti bayar dan saat pembayaran lunas. Satu alamat per baris." className="sm:col-span-2"><Textarea name="adminEmails" defaultValue={s.adminEmails.join("\n")} placeholder={"admin@domain.com"} className="min-h-[70px]" /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" name="secure" defaultChecked={s.secure} className="h-4 w-4 rounded border-slate-300" />
                Gunakan SSL langsung (centang untuk port 465)
              </label>

              <div className="space-y-4 border-t border-slate-100 pt-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Isi email</p>
                  <p className="text-xs text-slate-500">Gunakan variabel dalam kurung kurawal; akan diganti otomatis saat dikirim.</p>
                </div>
                {events.map((e) => (
                  <div key={e} className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                    <p className="text-sm font-semibold text-ink">{AFF_EVENT_INFO[e].judul}</p>
                    <p className="mb-3 text-xs text-slate-500">{AFF_EVENT_INFO[e].kapan}</p>
                    <div className="space-y-3">
                      <Field label="Subjek"><Input name={`${e}_subject`} defaultValue={s.templates[e].subject} maxLength={200} /></Field>
                      <Field label="Pesan" hint={`Variabel: ${AFF_EVENT_INFO[e].vars.map((v) => `${v.kode} (${v.arti})`).join(", ")}`}>
                        <Textarea name={`${e}_message`} defaultValue={s.templates[e].message} maxLength={2000} className="min-h-[100px]" />
                      </Field>
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>
            {editable && <div className="flex justify-end"><SubmitButton>Simpan pengaturan email</SubmitButton></div>}
          </ActionForm>
        </CardBody>
      </Card>

      {editable && (
        <Card>
          <CardHeader title="Kirim email uji" subtitle="Simpan pengaturan dulu, lalu kirim email uji untuk memastikan SMTP benar." />
          <CardBody>
            <ActionForm action={sendTestEmailAction} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Alamat tujuan" className="flex-1"><Input name="to" type="email" placeholder="email@anda.com" required /></Field>
              <SubmitButton variant="secondary" pendingText="Mengirim...">Kirim email uji</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
