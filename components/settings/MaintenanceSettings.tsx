import { Wrench } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Alert, Card, CardBody, CardHeader, Field, Input, Textarea } from "@/components/ui";
import { toLocalInput } from "@/lib/format";
import { MAINTENANCE_DEFAULT, type Maintenance } from "@/lib/maintenance";
import { saveMaintenance } from "@/app/admin/settings/actions";

/** Tab Pengaturan → Maintenance: tutup Member Area untuk member (admin tetap bisa masuk). */
export function MaintenanceSettings({ m, editable }: { m: Maintenance; editable: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <CardHeader title="Mode Maintenance Member Area" subtitle="Saat aktif, member hanya melihat halaman maintenance dan tidak bisa membuka menu apa pun. Admin tetap bisa mengakses panel admin maupun Member Area." />
        <CardBody>
          <ActionForm action={saveMaintenance} className="space-y-4">
            <fieldset disabled={!editable} className="space-y-4">
              <label className={`flex items-start gap-3 rounded-md border p-4 ${m.enabled ? "border-amber-300 bg-amber-50" : "border-slate-200"}`}>
                <input type="checkbox" name="maintenance_enabled" defaultChecked={m.enabled} className="mt-0.5 h-5 w-5 rounded border-slate-300" />
                <span>
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Wrench className="h-4 w-4 text-amber-500" /> Aktifkan mode maintenance</span>
                  <span className="mt-0.5 block text-xs text-slate-500">Status saat ini: {m.enabled ? <b className="text-amber-700">AKTIF — member tidak bisa masuk</b> : <b className="text-emerald-700">Normal — member bisa masuk</b>}</span>
                </span>
              </label>
              <Field label="Judul" hint={`Kosong = "${MAINTENANCE_DEFAULT.title}".`}>
                <Input name="maintenance_title" defaultValue={m.title === MAINTENANCE_DEFAULT.title ? "" : m.title} maxLength={150} placeholder={MAINTENANCE_DEFAULT.title} />
              </Field>
              <Field label="Pesan untuk member" hint="Kosong = memakai pesan bawaan.">
                <Textarea name="maintenance_message" defaultValue={m.message === MAINTENANCE_DEFAULT.message ? "" : m.message} maxLength={2000} className="min-h-[110px]" placeholder={MAINTENANCE_DEFAULT.message} />
              </Field>
              <Field label="Perkiraan selesai (WIB, opsional)" hint="Ditampilkan ke member. Maintenance tidak mati otomatis — matikan manual setelah selesai.">
                <Input type="datetime-local" name="maintenance_until" defaultValue={toLocalInput(m.until)} />
              </Field>
            </fieldset>
            {editable ? <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div> : <Alert>Anda hanya memiliki akses lihat.</Alert>}
          </ActionForm>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Yang terjadi saat aktif" />
        <CardBody className="space-y-2 text-sm text-slate-600">
          <p>• Semua halaman <b>/member</b> menampilkan layar maintenance.</p>
          <p>• Aksi member (simpan profil, link, klaim tiket, dsb.) ikut ditolak.</p>
          <p>• Admin yang sedang login tetap bisa membuka panel admin &amp; Member Area untuk mengecek.</p>
          <p>• Halaman publik (pendaftaran, tiket, pembayaran, link referral) tetap berjalan normal.</p>
        </CardBody>
      </Card>
    </div>
  );
}
