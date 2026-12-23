import { CheckCircle2, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { Alert, Card, CardBody, CardHeader, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { ActionForm, CopyButton, SubmitButton } from "@/components/forms";
import { saveSettings } from "./actions";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { fmtDateTime } from "@/lib/format";
import { getEmailSettings } from "@/lib/mail";
import { EmailSettingsForm } from "@/components/settings/EmailSettingsForm";
import { BankAccountsField } from "@/components/settings/BankAccountsField";
import { WhatsappSettings } from "@/components/settings/WhatsappSettings";
import { MaintenanceSettings } from "@/components/settings/MaintenanceSettings";
import { getMaintenance } from "@/lib/maintenance";
import { ALL_VIDEO_EXTS, VIDEO_ABS_MAX_MB, getVideoUploadConfig } from "@/lib/video-settings";

export const metadata = { title: "Pengaturan" };

const SECRETS: [string, string][] = [
  ["AUTH_SECRET", "Rahasia sesi admin"],
  ["BDK_DATABASE_URL", "Koneksi read-only database BDK"],
  ["BDK_WEBHOOK_SECRET", "Secret HMAC webhook BDK"],
  ["XENDIT_SECRET_KEY", "Xendit secret key"],
  ["XENDIT_CALLBACK_TOKEN", "Xendit callback token"],
  ["MIDTRANS_SERVER_KEY", "Midtrans server key"],
];

export const dynamic = "force-dynamic";

const TABS = [["umum", "Umum"], ["email", "Pengaturan Email"], ["whatsapp", "Notifikasi WhatsApp"], ["maintenance", "Maintenance"]] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const admin = await requirePage("setting");
  const tabParam = (await searchParams).tab;
  const tab = TABS.some(([k]) => k === tabParam) ? (tabParam as (typeof TABS)[number][0]) : "umum";
  const rows = await prisma.setting.findMany();
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const vcfg = await getVideoUploadConfig();
  // Kesehatan webhook BDK: pendaftar dari link member hanya tercatat bila webhook ini masuk.
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const [bdkLast, bdkFailed] = tab === "umum" ? await Promise.all([
    prisma.webhookEvent.findFirst({ where: { source: "BDK" }, orderBy: { createdAt: "desc" }, select: { createdAt: true, status: true, eventType: true } }),
    prisma.webhookEvent.findMany({ where: { source: "BDK", status: "FAILED", createdAt: { gte: weekAgo } }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, eventId: true, error: true, createdAt: true } }),
  ]) : [null, []];
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100";
  const editable = can(admin, "setting", "update");
  const hooks: [string, string][] = [
    ["Webhook BDK (bisnisdikorea.com)", `${base}/api/v1/webhooks/bdk`],
    ["Webhook Xendit", `${base}/api/v1/webhooks/payment/xendit`],
    ["Webhook Midtrans", `${base}/api/v1/webhooks/payment/midtrans`],
    ["Format referral link", `${base}/r/{KODE_AFFILIATE}/{kode_produk}`],
  ];

  return (
    <>
      <PageHeader title="Pengaturan" subtitle="Konfigurasi umum sistem, notifikasi email & WhatsApp, serta informasi integrasi." />
      <nav className="mb-5 flex gap-1.5 overflow-x-auto pb-1" aria-label="Bagian pengaturan">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/admin/settings${k === "umum" ? "" : `?tab=${k}`}`} className={cn("shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-[13px] font-semibold transition", tab === k ? "border-primary bg-primary text-white" : "border-slate-200/80 bg-white text-ink-700 hover:border-slate-300")}>{label}</Link>
        ))}
      </nav>
      {tab === "email" && <EmailSettingsForm s={await getEmailSettings()} editable={editable} />}
      {tab === "whatsapp" && <WhatsappSettings editable={editable} />}
      {tab === "maintenance" && <MaintenanceSettings m={await getMaintenance()} editable={editable} />}
      {tab === "umum" && (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Pengaturan Umum" />
          <CardBody>
            <ActionForm action={saveSettings} className="space-y-4">
              <fieldset disabled={!editable} className="space-y-4">
                <Field label="Nama perusahaan" required><Input name="company_name" defaultValue={s.company_name ?? ""} /></Field>
                <Field label="WhatsApp Customer Service" hint="Nomor CS yang dipakai untuk tautan chat bantuan. Kosong = memakai nomor admin pertama di notifikasi WhatsApp."><Input name="cs_whatsapp" defaultValue={s.cs_whatsapp ?? ""} placeholder="08123456789" /></Field>
                <Field label="Rekening pembayaran" hint="Ditampilkan pada halaman invoice/checkout pelanggan.">
                  <BankAccountsField initial={s.bank_accounts ?? ""} />
                </Field>
                <Field label="Instruksi pembayaran"><Textarea name="payment_instructions" defaultValue={s.payment_instructions ?? ""} /></Field>
                <div className="space-y-3 rounded-md border border-slate-200 p-3">
                  <p className="text-xs font-semibold text-ink-700">Kode unik pembayaran (transfer manual)</p>
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input type="checkbox" name="payment_unique_code_enabled" defaultChecked={s.payment_unique_code_enabled === "1"} className="h-4 w-4 rounded border-slate-300" />
                    Tambahkan kode unik di belakang nominal transfer
                  </label>
                  <Field label="Jumlah digit kode unik" hint="Contoh 2 digit: invoice Rp100.000 → transfer Rp100.037. Kode dibuat acak per invoice & dihindari kembar dengan invoice lain yang nominalnya sama. Kode unik tidak mengubah total order, omzet, maupun komisi.">
                    <Select name="payment_unique_code_digits" defaultValue={s.payment_unique_code_digits ?? "2"}>
                      <option value="1">1 digit (Rp1–Rp9)</option>
                      <option value="2">2 digit (Rp1–Rp99)</option>
                      <option value="3">3 digit (Rp1–Rp999)</option>
                    </Select>
                  </Field>
                </div>
                <Field label="Syarat & ketentuan member" hint="Ditampilkan pada formulir pendaftaran member publik.">
                  <Textarea name="affiliate_terms" defaultValue={s.affiliate_terms ?? ""} className="min-h-[140px]" />
                </Field>
                <Field label="Link grup WhatsApp peserta/pembeli" hint="Muncul sebagai pop up & tombol 'Gabung grup WhatsApp' setelah pembeli mengirim bukti pembayaran."><Input name="buyer_group_url" defaultValue={s.buyer_group_url ?? ""} placeholder="https://chat.whatsapp.com/..." /></Field>
                <Field label="Link group member" hint="Tombol 'Group Member' di dashboard member. Contoh: link grup WhatsApp/Telegram."><Input name="affiliate_group_url" defaultValue={s.affiliate_group_url ?? ""} placeholder="https://chat.whatsapp.com/..." /></Field>
                <Field label="Link E-Form Enagic (member)" hint="Tombol 'E-Form Enagic' di menu cepat dashboard member."><Input name="affiliate_eform_url" defaultValue={s.affiliate_eform_url ?? ""} placeholder="https://..." /></Field>
                <Field label="Link Enagic Rank (member)" hint="Tombol 'Enagic Rank' di menu cepat dashboard member."><Input name="affiliate_rank_url" defaultValue={s.affiliate_rank_url ?? ""} placeholder="https://..." /></Field>
                <Field label="Link bank materi (member)" hint="Tombol 'SM-Class' di menu cepat, mis. folder Google Drive."><Input name="affiliate_materials_url" defaultValue={s.affiliate_materials_url ?? ""} placeholder="https://drive.google.com/..." /></Field>
                <div className="space-y-3 rounded-md border border-slate-200 p-3">
                  <p className="text-xs font-semibold text-ink-700">Upload video member</p>
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input type="checkbox" name="video_upload_enabled" defaultChecked={vcfg.enabled} className="h-4 w-4 rounded border-slate-300" />
                    Izinkan upload file video (jika dimatikan, hanya link video yang bisa dipakai)
                  </label>
                  <Field label="Ukuran maksimal per video (MB)" hint={`1–${VIDEO_ABS_MAX_MB} MB.`}><Input name="video_max_mb" type="number" min={1} max={VIDEO_ABS_MAX_MB} defaultValue={vcfg.maxMb} /></Field>
                  <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                    {ALL_VIDEO_EXTS.map((e) => (
                      <label key={e} className="flex items-center gap-2"><input type="checkbox" name="video_allowed_types" value={e} defaultChecked={vcfg.exts.includes(e)} className="h-4 w-4 rounded border-slate-300" />{e.toUpperCase()}</label>
                    ))}
                  </div>
                </div>
                <Field label="Link Telegram Bank Konten (member)" hint="Tombol 'Bank Konten' di menu Tools Marketing member."><Input name="content_bank_telegram_url" defaultValue={s.content_bank_telegram_url ?? ""} placeholder="https://t.me/..." /></Field>
                <Field label="Kebijakan tiket kedaluwarsa" hint="Perlakuan kuota tiket member yang belum terjual saat event berakhir.">
                  <Select name="ticket_expiry_policy" defaultValue={s.ticket_expiry_policy ?? "FORFEIT"}>
                    <option value="FORFEIT">Hangus (tidak dikembalikan)</option>
                    <option value="RETURN_TO_CENTRAL">Dikembalikan ke stok pusat</option>
                  </Select>
                </Field>
                <Field label="Aturan atribusi" hint="Tersimpan per lead; perubahan kebijakan tidak mengubah transaksi lama.">
                  <Input value={s.attribution_rule ?? "FIRST_ELIGIBLE_TOUCH"} readOnly className="bg-slate-50" />
                </Field>
              </fieldset>
              {editable ? <div className="flex justify-end"><SubmitButton>Simpan pengaturan</SubmitButton></div> : <Alert>Anda hanya memiliki akses lihat.</Alert>}
            </ActionForm>
          </CardBody>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Integrasi" subtitle="URL yang didaftarkan pada sistem eksternal." />
            <CardBody className="space-y-3">
              {hooks.map(([label, url]) => (
                <div key={label}>
                  <p className="text-xs font-semibold text-slate-500">{label}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-50 px-2 py-1.5 text-xs text-slate-700">{url}</code>
                    <CopyButton text={url} />
                  </div>
                </div>
              ))}
              <div className="rounded-md border border-slate-200 p-3 text-xs">
                <p className="font-semibold text-slate-700">Webhook BDK terakhir masuk</p>
                <p className="mt-1 text-slate-600">{bdkLast ? <>{fmtDateTime(bdkLast.createdAt)} · {bdkLast.eventType} · <b className={bdkLast.status === "FAILED" ? "text-rose-600" : "text-emerald-700"}>{bdkLast.status}</b></> : <span className="text-amber-700">Belum pernah ada. Cek KATSM_URL & KATSM_WEBHOOK_SECRET di server BDK.</span>}</p>
                {bdkFailed.length > 0 && (
                  <div className="mt-2 space-y-1 rounded bg-rose-50 p-2 text-rose-700">
                    <p className="font-semibold">{bdkFailed.length} webhook gagal (7 hari terakhir)</p>
                    {bdkFailed.map((f) => <p key={f.id} className="break-words">{fmtDateTime(f.createdAt)} · {f.eventId}: {f.error ?? "-"}</p>)}
                  </div>
                )}
                <p className="mt-2 text-[11px] text-slate-400">Webhook dengan signature salah (401) tidak tercatat di sini — cek log server BDK bila pendaftar dari link member tidak muncul.</p>
              </div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Status Konfigurasi" subtitle="Nilai rahasia tidak pernah ditampilkan." />
            <CardBody>
              <ul className="space-y-2 text-sm">
                {SECRETS.map(([k, label]) => {
                  const ok = Boolean(process.env[k]);
                  return (
                    <li key={k} className="flex items-center justify-between gap-2">
                      <span><span className="font-mono text-xs text-slate-500">{k}</span><br />{label}</span>
                      {ok ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <XCircle className="h-5 w-5 text-slate-300" />}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-[11px] text-slate-400">Ubah nilai pada file <code>.env</code> server lalu restart aplikasi.</p>
            </CardBody>
          </Card>
        </div>
      </div>
      )}
    </>
  );
}
