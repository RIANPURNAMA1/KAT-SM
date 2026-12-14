import QRCode from "qrcode";
import { requestBaseUrl } from "@/lib/app-url";
import { Download, ExternalLink, Link2 } from "lucide-react";
import { Card, CardHeader, btnClass } from "@/components/ui";
import { CopyButton } from "@/components/forms";

/** Link pendaftaran pusat (tanpa ?ref) — pendaftar masuk ke pusat, tanpa komisi affiliate. */
export function centralRegistrationUrl(slug: string, base: string) {
  return `${base}/tiket/${slug}`;
}

type LinkState = { tone: string; label: string; note: string; open: boolean };

/** Halaman publik hanya melayani event PUBLISHED yang belum berakhir. */
export function registrationLinkState(ev: { status: string; startAt: Date; endAt: Date | null }): LinkState {
  if (ev.status === "DRAFT")
    return { tone: "bg-amber-50 text-amber-700", label: "Belum aktif", note: "Event masih draft — publikasikan dulu agar link bisa dibuka calon peserta.", open: false };
  if (ev.status === "CANCELLED")
    return { tone: "bg-rose-50 text-rose-700", label: "Ditutup", note: "Event dibatalkan — link tidak bisa dibuka.", open: false };
  if (ev.status === "COMPLETED" || (ev.endAt ?? ev.startAt) < new Date())
    return { tone: "bg-slate-100 text-slate-600", label: "Ditutup", note: "Event sudah selesai — pendaftaran ditutup.", open: false };
  return { tone: "bg-emerald-50 text-emerald-700", label: "Aktif", note: "Bagikan link atau QR ini di kanal resmi pusat.", open: true };
}

export async function EventRegistrationLink({ event }: { event: { slug: string; name: string; isPaid: boolean; status: string; startAt: Date; endAt: Date | null } }) {
  const url = centralRegistrationUrl(event.slug, await requestBaseUrl());
  const state = registrationLinkState(event);
  const qr = await QRCode.toDataURL(url, { width: 480, margin: 1 });

  return (
    <Card>
      <CardHeader
        title="Link Pendaftaran Pusat"
        action={<span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${state.tone}`}>{state.label}</span>}
      />
      <div className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 shrink-0 text-slate-400" />
          <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-50 px-2 py-1.5 text-xs text-slate-600">{url}</code>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={url} label="Salin link" />
          <a href={url} target="_blank" rel="noopener noreferrer" className={btnClass("secondary", "sm")}>
            <ExternalLink className="h-3.5 w-3.5" /> Buka
          </a>
          <a href={qr} download={`qr-pendaftaran-${event.slug}.png`} className={btnClass("secondary", "sm")}>
            <Download className="h-3.5 w-3.5" /> Unduh QR
          </a>
        </div>
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR pendaftaran ${event.name}`} className={`h-28 w-28 shrink-0 rounded-md border border-slate-100 ${state.open ? "" : "opacity-40"}`} />
          <div className="space-y-1.5 text-xs leading-relaxed text-slate-500">
            <p className={state.open ? "" : "font-medium text-slate-700"}>{state.note}</p>
            <p>
              Pendaftar lewat link ini tercatat sebagai <b className="text-slate-700">pendaftar pusat</b>
              {event.isPaid ? " (tiket dari stok pusat)" : ""} — tanpa affiliate dan tanpa komisi. Member memakai link
              mereka sendiri (dengan kode ref) dari halaman Event member.
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
