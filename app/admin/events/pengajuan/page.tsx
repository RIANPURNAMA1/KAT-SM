import Link from "next/link";
import { Eye } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, number } from "@/lib/format";
import { Card, CardHeader, EmptyRow, Field, LinkButton, PageHeader, StatusBadge, Table, Td, Textarea, Th, THead } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { FilterBar, FilterSelect, Pagination, pageOf, sp1, type SP } from "@/components/list";
import { OPEN_PROPOSAL_STATUSES, PROPOSAL_STATUS_LABEL, type ProposalStatus } from "@/lib/services/event-proposal";
import { daftarPembicara } from "@/lib/services/event-speaker";
import { approveProposal, holdProposal, rejectProposal, saveSpeakers } from "./actions";

export const metadata = { title: "Pengajuan Event" };
export const dynamic = "force-dynamic";

export default async function EventProposalsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("event");
  const canReview = can(admin, "event", "update");
  const canCreate = can(admin, "event", "create");
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const q = sp1(sp, "q");
  const status = sp1(sp, "status");
  const where: Prisma.EventProposalWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { location: { contains: q } }, { affiliate: { name: { contains: q } } }] } : {}),
  };
  const [rows, total, pending, speakers] = await Promise.all([
    prisma.eventProposal.findMany({ where, skip, take, orderBy: { createdAt: "desc" }, include: { affiliate: { select: { name: true, whatsapp: true } } } }),
    prisma.eventProposal.count({ where }),
    prisma.eventProposal.count({ where: { status: "PENDING" } }),
    daftarPembicara(),
  ]);

  return (
    <>
      <PageHeader title="Pengajuan Event" subtitle={`Pengajuan seminar dari member. ${number(pending)} menunggu ditinjau.`} />
      <Card>
        <FilterBar sp={sp} placeholder="Cari nama event / lokasi / member...">
          <FilterSelect name="status" sp={sp} options={Object.entries(PROPOSAL_STATUS_LABEL)} all="Semua status" />
        </FilterBar>
        <Table>
          <THead>
            <tr><Th>Event</Th><Th>Pengaju</Th><Th>Jadwal</Th><Th>Lokasi</Th><Th>Kapasitas</Th><Th>Status</Th><Th className="text-right">Aksi</Th></tr>
          </THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={7} text="Belum ada pengajuan event." />}
            {rows.map((r) => (
              <tr key={r.id} className="align-top hover:bg-slate-50/60">
                <Td className="min-w-[200px] font-medium text-slate-800"><Link href={`/admin/events/pengajuan/${r.id}`} className="hover:text-brand-600 hover:underline">{r.name}</Link>{r.slug && <span className="block text-[11px] font-normal text-slate-400">{r.slug}</span>}{r.speaker && <span className="block text-xs font-normal text-slate-500">Pembicara: {r.speaker}</span>}</Td>
                <Td className="whitespace-nowrap">{r.affiliate.name}<span className="block text-[11px] text-slate-400">{r.affiliate.whatsapp}</span></Td>
                <Td className="whitespace-nowrap text-xs">{fmtDateTime(r.startAt)}{r.endAt && <span className="block text-slate-400">s.d. {fmtDateTime(r.endAt)}</span>}</Td>
                <Td className="min-w-[160px] max-w-xs text-xs">{r.location ?? "-"}</Td>
                <Td className="tabular-nums">{number(r.capacity)}</Td>
                <Td>
                  <StatusBadge status={r.status} label={PROPOSAL_STATUS_LABEL[r.status as ProposalStatus]} />
                  {r.reviewedBy && <span className="mt-1 block text-[11px] text-slate-400">oleh {r.reviewedBy}</span>}
                  {r.reviewNote && <span className="block max-w-[200px] text-[11px] text-slate-500">{r.reviewNote}</span>}
                </Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-1.5">
                    <LinkButton href={`/admin/events/pengajuan/${r.id}`} variant="secondary" size="sm"><Eye className="h-3.5 w-3.5" /> Detail</LinkButton>
                    {OPEN_PROPOSAL_STATUSES.includes(r.status as ProposalStatus) && canCreate && <ActionButton action={approveProposal} fields={{ id: r.id }} label="Setujui" variant="success" confirm={`Setujui "${r.name}"? Event masuk ke daftar Event sebagai draft.`} />}
                    {r.status === "PENDING" && canReview && <ActionButton action={holdProposal} fields={{ id: r.id }} label="Tahan" variant="secondary" reasonPrompt="Alasan ditahan:" title="Tahan pengajuan" confirmLabel="Tahan" />}
                    {OPEN_PROPOSAL_STATUSES.includes(r.status as ProposalStatus) && canReview && <ActionButton action={rejectProposal} fields={{ id: r.id }} label="Tolak" variant="danger" reasonPrompt="Alasan penolakan:" />}
                    {r.eventId && <Link href={`/admin/events/${r.eventId}`} className="text-xs font-semibold text-brand-600 hover:underline">Lihat event</Link>}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/events/pengajuan" />
      </Card>
      {canReview && (
        <Card className="mt-5">
          <CardHeader title="Daftar pembicara" subtitle="Pilihan di form pengajuan event member. Member juga tetap bisa menuliskan nama sendiri." />
          <ActionForm action={saveSpeakers} className="space-y-3 p-5">
            <Field label="Nama pembicara" hint="Satu nama per baris.">
              <Textarea name="speakers" rows={5} defaultValue={speakers.join("\n")} />
            </Field>
            <div className="flex justify-end"><SubmitButton>Simpan daftar</SubmitButton></div>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
