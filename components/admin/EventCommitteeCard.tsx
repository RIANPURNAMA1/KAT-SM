import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { anggotaPanitia, MAX_ANGGOTA } from "@/lib/services/event-proposer";
import { addCommitteeByAdmin, removeCommitteeByAdmin } from "@/app/admin/events/actions";
import { Card, CardHeader, Input } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";

/** Kartu Panitia di detail event admin: pusat menunjuk member yang membantu di event ini. */
export async function EventCommitteeCard({ eventId, canUpdate }: { eventId: number; canUpdate: boolean }) {
  const [members, proposal] = await Promise.all([
    anggotaPanitia(eventId),
    prisma.eventProposal.findFirst({ where: { eventId, status: "APPROVED" }, select: { affiliate: { select: { id: true, name: true, code: true } } } }),
  ]);
  const pengaju = proposal?.affiliate ?? null;
  const penuh = members.length >= MAX_ANGGOTA;
  const options = canUpdate && !penuh
    ? await prisma.affiliate.findMany({
        where: { status: "APPROVED", code: { not: null }, id: { notIn: [...(pengaju ? [pengaju.id] : []), ...members.map((m) => m.affiliateId)] } },
        select: { id: true, name: true, code: true }, orderBy: { name: "asc" },
      })
    : [];
  const listId = `calon-panitia-${eventId}`;

  return (
    <Card>
      <CardHeader title="Panitia" action={<span className="text-xs tabular-nums text-slate-500">{members.length} / {MAX_ANGGOTA}</span>} />
      <div className="space-y-4 p-5">
        <p className="text-xs leading-relaxed text-slate-500">Member yang ditunjuk bisa melihat data semua peserta (termasuk nomor WhatsApp dan email), menandai hadir, serta mengunduh QR absensi dan badge dari akunnya.</p>
        {canUpdate && (penuh ? (
          <p className="text-xs font-medium text-amber-700">Panitia sudah penuh. Hapus salah satu untuk menambah yang baru.</p>
        ) : (
          <ActionForm action={addCommitteeByAdmin} resetOnSuccess className="space-y-2">
            <input type="hidden" name="id" value={eventId} />
            <div className="flex gap-2">
              <Input name="member" list={listId} required autoComplete="off" placeholder="Cari nama atau kode member" aria-label="Cari nama atau kode member" className="min-w-0 flex-1" />
              <datalist id={listId}>{options.map((o) => <option key={o.id} value={`${o.name} (${o.code})`} />)}</datalist>
              <SubmitButton size="md"><UserPlus className="h-4 w-4" /> Tambah</SubmitButton>
            </div>
          </ActionForm>
        ))}
        {!pengaju && members.length === 0 ? (
          <p className="text-sm text-slate-400">Belum ada panitia.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pengaju && (
              <li className="flex items-center justify-between gap-3 py-2.5">
                <Nama name={pengaju.name} code={pengaju.code} />
                <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">Pengaju</span>
              </li>
            )}
            {members.map((m) => (
              <li key={m.affiliateId} className="flex items-center justify-between gap-3 py-2.5">
                <Nama name={m.name} code={m.code} />
                {canUpdate && <ActionButton action={removeCommitteeByAdmin} fields={{ id: eventId, memberId: m.affiliateId }} label="Hapus" variant="danger" confirm={`Hapus ${m.name} dari panitia? Aksesnya ke data peserta event ini langsung ditutup.`} />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function Nama({ name, code }: { name: string; code: string | null }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-slate-800">{name}</p>
      {code && <p className="font-mono text-[11px] text-slate-500">{code}</p>}
    </div>
  );
}
