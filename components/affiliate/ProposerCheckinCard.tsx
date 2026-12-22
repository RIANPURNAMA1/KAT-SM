import QRCode from "qrcode";
import { getLocale, getTranslations } from "next-intl/server";
import { Download, ExternalLink, FileText, Printer, QrCode } from "lucide-react";
import { intlLocale } from "@/i18n/config";
import { requestBaseUrl } from "@/lib/app-url";
import { number } from "@/lib/format";
import { checkinAdmin, statusCheckin, type CheckinMode } from "@/lib/services/checkin";
import { regenerateProposerCheckin, setProposerCheckinMode } from "@/app/member/proposal-actions";
import { Panel } from "@/components/affiliate/Panel";
import { btnClass, Select } from "@/components/ui";
import { ActionButton, ActionForm, CopyButton, SubmitButton } from "@/components/forms";

const MODES: CheckinMode[] = ["auto", "open", "closed"];

/** Kartu Absensi QR untuk panitia event. Pemanggil wajib sudah memastikan aksesnya; canManage = pengaju (atur waktu & ganti QR). */
export async function ProposerCheckinCard({ eventId, published, attended, total, canManage }: { eventId: number; canManage: boolean; published: boolean; attended: number; total: number }) {
  const ev = await checkinAdmin(eventId);
  if (!ev?.token) return null;
  const t = await getTranslations("panitia.checkin");
  const loc = await getLocale();
  const url = `${await requestBaseUrl()}/absen/${ev.token}`;
  const qr = await QRCode.toDataURL(url, { width: 600, margin: 1 });
  const st = statusCheckin(ev);
  const open = published && st.buka;
  const note = !published ? t("notPublished")
    : st.buka ? t("openNow")
    : st.bukaPada ? t("opensAt", { when: st.bukaPada.toLocaleString(intlLocale(loc), { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })
    : t(ev.mode === "closed" ? "closedByCommittee" : "ended");
  const base = `/member/events/${eventId}/peserta`;

  return (
    <Panel className="p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-slate-900">{t("title")}</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${open ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{open ? t("open") : t("closed")}</span>
      </div>
      <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt={t("qrAlt", { name: ev.name })} className={`h-40 w-40 shrink-0 rounded-xl border border-slate-100 ${open ? "" : "opacity-50"}`} />
        <div className="min-w-0 space-y-2 text-center text-xs leading-relaxed text-slate-500 sm:text-left">
          <p>{t("desc")}</p>
          <p className="font-medium text-slate-700">{note}</p>
          <p><b className="text-base tabular-nums text-slate-900">{number(attended, loc)}</b> / {t("attendedOf", { total: number(total, loc) })}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <a href={`${base}/qr-pdf`} download className={btnClass("primary", "sm")}><FileText className="h-3.5 w-3.5" /> {t("pdf")}</a>
        <a href={`${base}/poster`} target="_blank" className={btnClass("secondary", "sm")}><Printer className="h-3.5 w-3.5" /> {t("poster")}</a>
        <a href={qr} download={`qr-absensi-event-${eventId}.png`} className={btnClass("secondary", "sm")}><Download className="h-3.5 w-3.5" /> {t("png")}</a>
        <CopyButton text={url} label={t("copy")} />
        <a href={url} target="_blank" rel="noopener noreferrer" className={btnClass("secondary", "sm")}><ExternalLink className="h-3.5 w-3.5" /> {t("try")}</a>
      </div>

      {canManage && <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
        <ActionForm action={setProposerCheckinMode} className="flex min-w-[220px] flex-1 items-end gap-2">
          <input type="hidden" name="eventId" value={eventId} />
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">{t("time")}</span>
            <Select name="mode" defaultValue={ev.mode} className="w-full text-xs">
              {MODES.map((m) => <option key={m} value={m}>{t(`mode.${m}`)}</option>)}
            </Select>
          </label>
          <SubmitButton variant="secondary" size="sm">{t("save")}</SubmitButton>
        </ActionForm>
        <ActionButton action={regenerateProposerCheckin} fields={{ eventId }} label={<><QrCode className="h-3.5 w-3.5" /> {t("regenerate")}</>} confirm={t("regenerateConfirm")} />
      </div>}
    </Panel>
  );
}
