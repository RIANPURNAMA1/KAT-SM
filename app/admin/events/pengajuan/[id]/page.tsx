import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, number } from "@/lib/format";
import { categoryLabels } from "@/lib/services/event-category";
import { Card, CardHeader, LinkButton, PageHeader, StatusBadge } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { OPEN_PROPOSAL_STATUSES, PROPOSAL_STATUS_LABEL, type ProposalStatus } from "@/lib/services/event-proposal";
import { approveProposal, holdProposal, rejectProposal } from "../actions";

export const metadata = { title: "Detail Pengajuan Event" };
export const dynamic = "force-dynamic";

function Rows({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-slate-100 px-5 pb-4 pt-2 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="grid gap-1 py-2.5 sm:grid-cols-[180px_minmax(0,1fr)]">
          <dt className="text-slate-500">{label}</dt>
          <dd className="break-words font-medium text-slate-800">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function EventProposalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("event");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [p, labels] = await Promise.all([
    prisma.eventProposal.findUnique({ where: { id }, include: { affiliate: { select: { name: true, code: true, whatsapp: true, email: true } } } }),
    categoryLabels(),
  ]);
  if (!p) notFound();
  const open = OPEN_PROPOSAL_STATUSES.includes(p.status as ProposalStatus);

  return (
    <>
      <PageHeader
        title={p.name}
        subtitle="Detail pengajuan event"
        back={{ href: "/admin/events/pengajuan", label: "Pengajuan Event" }}
        actions={
          <>
            {open && can(admin, "event", "create") && <ActionButton action={approveProposal} fields={{ id: p.id }} label="Setujui" variant="success" size="md" confirm={`Setujui "${p.name}"? Event masuk ke daftar Event sebagai draft.`} />}
            {p.status === "PENDING" && can(admin, "event", "update") && <ActionButton action={holdProposal} fields={{ id: p.id }} label="Tahan" variant="secondary" size="md" reasonPrompt="Alasan ditahan:" title="Tahan pengajuan" confirmLabel="Tahan" />}
            {open && can(admin, "event", "update") && <ActionButton action={rejectProposal} fields={{ id: p.id }} label="Tolak" variant="danger" size="md" reasonPrompt="Alasan penolakan:" />}
            {p.eventId && <LinkButton href={`/admin/events/${p.eventId}`} variant="secondary">Lihat event</LinkButton>}
          </>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Data event" action={<StatusBadge status={p.status} label={PROPOSAL_STATUS_LABEL[p.status as ProposalStatus]} />} />
          <Rows items={[
            ["Nama event", p.name],
            ["Slug URL", p.slug ?? "Otomatis dari nama event"],
            ["Kategori", labels[p.category] ?? p.category],
            ["Pembicara", p.speaker ?? "-"],
            ["Mulai (WIB)", fmtDateTime(p.startAt)],
            ["Selesai (WIB)", p.endAt ? fmtDateTime(p.endAt) : "-"],
            ["Lokasi", p.location ?? "-"],
            ["Kapasitas", `${number(p.capacity)} peserta`],
          ]} />
        </Card>
        <Card>
          <CardHeader title="Pengaju" />
          <Rows items={[
            ["Nama", p.affiliate.name],
            ["Kode member", p.affiliate.code ?? "-"],
            ["WhatsApp", p.affiliate.whatsapp],
            ["Email", p.affiliate.email],
            ["Diajukan", fmtDateTime(p.createdAt)],
            ...(p.reviewedBy ? [["Ditinjau", `${p.reviewedBy}, ${fmtDateTime(p.reviewedAt)}`] as [string, ReactNode]] : []),
            ...(p.reviewNote ? [["Catatan", p.reviewNote] as [string, ReactNode]] : []),
          ]} />
        </Card>
      </div>
    </>
  );
}
