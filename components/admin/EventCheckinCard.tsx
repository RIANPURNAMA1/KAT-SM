import Link from "next/link";
import QRCode from "qrcode";
import { ClipboardList, Download, ExternalLink, FileText, Printer, QrCode } from "lucide-react";
import { requestBaseUrl } from "@/lib/app-url";
import { prisma } from "@/lib/db";
import { CHECKIN_MODE_LABEL, checkinAdmin, statusCheckin, type CheckinMode } from "@/lib/services/checkin";
import { Card, CardHeader, Select, btnClass } from "@/components/ui";
import { ActionButton, ActionForm, CopyButton, SubmitButton } from "@/components/forms";
import { regenerateCheckinAction, setCheckinModeAction } from "@/app/admin/events/actions";

const jam = (d: Date) => d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Kartu Absensi QR di detail event admin: QR untuk dipajang di lokasi, mode buka/tutup, dan ganti QR. */
export async function EventCheckinCard({ eventId, canUpdate }: { eventId: number; canUpdate: boolean }) {
  const ev = await checkinAdmin(eventId);
  if (!ev?.token) return null;
  const url = `${await requestBaseUrl()}/absen/${ev.token}`;
  const qr = await QRCode.toDataURL(url, { width: 600, margin: 1 });
  const st = statusCheckin(ev);
  const [hadir, total] = await Promise.all([
    prisma.eventParticipant.count({ where: { eventId, status: "ATTENDED" } }),
    prisma.eventParticipant.count({ where: { eventId, status: { not: "CANCELLED" } } }),
  ]);

  return (
    <Card>
      <CardHeader
        title="Absensi QR"
        action={<span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.buka ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{st.buka ? "Dibuka" : "Ditutup"}</span>}
      />
      <div className="space-y-4 p-5">
        <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR absensi ${ev.name}`} className={`h-32 w-32 shrink-0 rounded-md border border-slate-100 ${st.buka ? "" : "opacity-50"}`} />
          <div className="min-w-0 space-y-2 text-xs leading-relaxed text-slate-500">
            <p>Pajang QR ini di lokasi event. Peserta scan, isi email pendaftaran, lalu konfirmasi kehadiran. Status di tabel peserta berubah jadi <b className="text-slate-700">Hadir</b> otomatis.</p>
            <p className="font-medium text-slate-700">
              {st.buka ? "Peserta bisa absen sekarang." : st.bukaPada ? `Dibuka otomatis ${jam(st.bukaPada)} WIB.` : st.pesan}
            </p>
            <p><b className="text-base text-slate-900 tabular-nums">{hadir}</b> / {total} peserta sudah hadir · <Link href={`/admin/events/${eventId}/peserta`} className="font-semibold text-brand-600 hover:underline">Lihat tabel</Link></p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <a href={`/admin/events/${eventId}/absensi/pdf`} download className={btnClass("primary", "sm")}><FileText className="h-3.5 w-3.5" /> Unduh PDF</a>
          <a href={`/admin/events/${eventId}/absensi`} target="_blank" className={btnClass("secondary", "sm")}><Printer className="h-3.5 w-3.5" /> Cetak poster</a>
          <a href={qr} download={`qr-absensi-event-${eventId}.png`} className={btnClass("secondary", "sm")}><Download className="h-3.5 w-3.5" /> Unduh PNG</a>
          <CopyButton text={url} label="Salin link" />
          <a href={url} target="_blank" rel="noopener noreferrer" className={btnClass("secondary", "sm")}><ExternalLink className="h-3.5 w-3.5" /> Coba</a>
        </div>

        <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/60 p-3">
          <p className="text-xs font-semibold text-slate-700">Absensi manual (cadangan)</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">Bila scan QR terkendala, cetak daftar hadir berisi semua peserta untuk diparaf langsung, plus baris kosong untuk peserta tambahan.</p>
          <a href={`/admin/events/${eventId}/absensi/manual`} target="_blank" rel="noopener noreferrer" className={`${btnClass("secondary", "sm")} mt-2`}><ClipboardList className="h-3.5 w-3.5" /> Cetak daftar hadir (PDF)</a>
        </div>

        <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/60 p-3">
          <p className="text-xs font-semibold text-slate-700">Badge peserta</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">Badge nama semua peserta, 8 per lembar A4. Cetak skala 100% lalu potong di garis putus-putus.</p>
          {total > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <a href={`/admin/events/${eventId}/badge`} download className={btnClass("primary", "sm")}><FileText className="h-3.5 w-3.5" /> Unduh badge</a>
              <a href={`/admin/events/${eventId}/badge?cetak=1`} target="_blank" className={btnClass("secondary", "sm")}><Printer className="h-3.5 w-3.5" /> Cetak badge</a>
            </div>
          ) : (
            <p className="mt-2 text-xs font-medium text-slate-500">Belum ada peserta.</p>
          )}
        </div>

        {canUpdate && (
          <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
            <ActionForm action={setCheckinModeAction} className="flex min-w-0 flex-1 items-end gap-2">
              <input type="hidden" name="id" value={eventId} />
              <label className="min-w-0 flex-1">
                <span className="mb-1 block text-[11px] font-medium text-slate-500">Waktu absensi</span>
                <Select name="mode" defaultValue={ev.mode} className="w-full text-xs">
                  {(Object.keys(CHECKIN_MODE_LABEL) as CheckinMode[]).map((m) => <option key={m} value={m}>{CHECKIN_MODE_LABEL[m]}</option>)}
                </Select>
              </label>
              <SubmitButton variant="secondary" size="sm">Simpan</SubmitButton>
            </ActionForm>
            <ActionButton
              action={regenerateCheckinAction}
              fields={{ id: eventId }}
              label={<><QrCode className="h-3.5 w-3.5" /> Ganti QR</>}
              confirm="Buat QR baru? QR lama (termasuk yang sudah dicetak/dibagikan) langsung tidak berlaku."
            />
          </div>
        )}
      </div>
    </Card>
  );
}
