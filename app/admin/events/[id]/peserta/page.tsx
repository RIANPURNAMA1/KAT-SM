import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, number } from "@/lib/format";
import { PARTICIPANT_STATUS_LABEL } from "@/lib/services/event";
import { Card, EmptyRow, Field, Input, LinkButton, PageHeader, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { toQuery } from "@/components/f2/helpers";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { FilterBar, FilterSelect, Pagination, pageOf, sp1, type SP } from "@/components/list";
import { Users, CalendarCheck, Ticket, Trash2, Download } from "lucide-react";
import { addParticipant, deleteParticipant, setParticipantStatus } from "../../actions";
import { kehadiranPeserta } from "@/lib/services/checkin";
import { buktiPeserta } from "@/lib/services/event-pendaftar";
import { BuktiBayarCell } from "@/components/admin/BuktiBayarCell";

export const metadata = { title: "Data Pendaftar Event" };
export const dynamic = "force-dynamic";

type Answer = { label: string; value: string };

export default async function EventParticipantsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const admin = await requirePage("event");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const event = await prisma.event.findUnique({ where: { id }, select: { id: true, name: true, capacity: true } });
  if (!event) notFound();
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const q = sp1(sp, "q");
  const status = sp1(sp, "status");
  const where: Prisma.EventParticipantWhereInput = {
    eventId: id,
    ...(q ? { OR: [{ name: { contains: q } }, { whatsapp: { contains: q } }, { email: { contains: q } }, { ticketCode: { contains: q } }] } : {}),
    ...(status ? { status } : {}),
  };
  const [rows, total, all, attended, allExtra] = await Promise.all([
    prisma.eventParticipant.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.eventParticipant.count({ where }),
    prisma.eventParticipant.count({ where: { eventId: id, status: { not: "CANCELLED" } } }),
    prisma.eventParticipant.count({ where: { eventId: id, status: "ATTENDED" } }),
    prisma.eventParticipant.findMany({ where: { eventId: id }, select: { extra: true }, take: 1000 }),
  ]);
  // Kolom jawaban custom = gabungan label dari semua peserta (urutan kemunculan).
  const customLabels: string[] = [];
  for (const p of allExtra) for (const a of (Array.isArray(p.extra) ? (p.extra as Answer[]) : [])) if (a?.label && !customLabels.includes(a.label)) customLabels.push(a.label);
  const affIds = [...new Set(rows.map((r) => r.affiliateId).filter((x): x is number => x != null))];
  const affs = affIds.length ? await prisma.affiliate.findMany({ where: { id: { in: affIds } }, select: { id: true, name: true, code: true } }) : [];
  const affName = new Map(affs.map((a) => [a.id, `${a.name}${a.code ? ` (${a.code})` : ""}`]));
  const canUpdate = can(admin, "event", "update");
  const canDelete = can(admin, "event", "delete");
  const GENDER: Record<string, string> = { L: "Laki-laki", P: "Perempuan" };
  // Bukti bayar hanya untuk admin yang boleh melihat modul pembayaran.
  const lihatBayar = can(admin, "payment", "view");
  const buktiMap = lihatBayar ? await buktiPeserta(rows.map((r) => r.ticketCode)) : null;
  const colSpan = 14 + customLabels.length + (lihatBayar ? 1 : 0);
  // Jam hadir (absensi QR / tombol Hadir admin)
  const hadirMap = await kehadiranPeserta(id);

  return (
    <>
      <PageHeader
        title="Data Pendaftar"
        subtitle={event.name}
        back={{ href: `/admin/events/${event.id}`, label: "Detail event" }}
        actions={can(admin, "event", "export") ? (
          <LinkButton href={`/admin/events/${event.id}/peserta/export${toQuery(sp)}`} variant="secondary" prefetch={false}>
            <Download className="h-4 w-4" /> Unduh Excel
          </LinkButton>
        ) : undefined}
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard label="Peserta terdaftar" value={`${number(all)}${event.capacity ? ` / ${number(event.capacity)}` : ""}`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Hadir" value={number(attended)} tone="green" icon={<CalendarCheck className="h-5 w-5" />} />
        <StatCard label="Belum hadir" value={number(Math.max(0, all - attended))} tone="cyan" icon={<Ticket className="h-5 w-5" />} />
      </div>

      <Card>
        {canUpdate && (
          <ActionForm action={addParticipant} resetOnSuccess className="grid gap-3 px-5 pt-4 md:grid-cols-4 md:items-end">
            <input type="hidden" name="eventId" value={event.id} />
            <Field label="Nama"><Input name="name" required /></Field>
            <Field label="WhatsApp"><Input name="whatsapp" required placeholder="08xxxxxxxxxx" /></Field>
            <Field label="Email"><Input name="email" type="email" /></Field>
            <SubmitButton variant="secondary">Tambah peserta</SubmitButton>
          </ActionForm>
        )}
        <FilterBar sp={sp} placeholder="Cari nama / WhatsApp / email / kode tiket...">
          <FilterSelect name="status" sp={sp} options={Object.entries(PARTICIPANT_STATUS_LABEL)} all="Semua status" />
        </FilterBar>
        <Table>
          <THead>
            <tr>
              <Th>Nama</Th><Th>Jenis kelamin</Th><Th>WhatsApp</Th><Th>Email</Th><Th>Provinsi</Th><Th>Kab/Kota</Th><Th>Alamat</Th><Th>Motivasi</Th>
              {customLabels.map((l) => <Th key={l}>{l}</Th>)}
              <Th>Kode tiket</Th>{lihatBayar && <Th>Bukti bayar</Th>}<Th>Dibeli lewat</Th><Th>Terdaftar</Th><Th>Status</Th><Th>Hadir pukul</Th><Th className="text-right">Aksi</Th>
            </tr>
          </THead>
          <tbody>
            {rows.length === 0 && <EmptyRow colSpan={colSpan} text="Belum ada pendaftar." />}
            {rows.map((p) => {
              const ex = new Map((Array.isArray(p.extra) ? (p.extra as Answer[]) : []).map((a) => [a.label, a.value]));
              return (
                <tr key={p.id} className="align-top hover:bg-slate-50/60">
                  <Td className="whitespace-nowrap font-medium text-slate-800">{p.name}</Td>
                  <Td className="whitespace-nowrap">{p.gender ? GENDER[p.gender] ?? p.gender : "-"}</Td>
                  <Td className="whitespace-nowrap">{p.whatsapp}</Td>
                  <Td>{p.email ?? "-"}</Td>
                  <Td className="whitespace-nowrap">{p.province ?? "-"}</Td>
                  <Td className="whitespace-nowrap">{p.regency ?? "-"}</Td>
                  <Td className="min-w-[200px] max-w-xs text-xs">{p.address ?? "-"}</Td>
                  <Td className="min-w-[200px] max-w-xs text-xs">{p.motivation ?? "-"}</Td>
                  {customLabels.map((l) => <Td key={l} className="min-w-[120px] max-w-xs text-xs">{ex.get(l) ?? "-"}</Td>)}
                  <Td><code className="text-xs">{p.ticketCode ?? "-"}</code></Td>
                  {buktiMap && <Td><BuktiBayarCell bukti={p.ticketCode ? buktiMap.get(p.ticketCode) : undefined} nama={p.name} /></Td>}
                  <Td className="whitespace-nowrap text-xs">{p.affiliateId ? affName.get(p.affiliateId) ?? `Member #${p.affiliateId}` : "Pusat"}</Td>
                  <Td className="whitespace-nowrap text-xs">{fmtDateTime(p.createdAt)}</Td>
                  <Td><StatusBadge status={p.status === "REGISTERED" ? "BOOKED" : p.status} label={PARTICIPANT_STATUS_LABEL[p.status]} /></Td>
                  <Td className="whitespace-nowrap text-xs">
                    {(() => { const h = p.status === "ATTENDED" ? hadirMap.get(p.id) : undefined; return h ? (<>{fmtDateTime(h.at)}<span className="block text-[11px] text-slate-400">{h.via === "QR" ? "via scan QR" : h.via === "PANITIA" ? "manual panitia" : "manual admin"}</span></>) : "-"; })()}
                  </Td>
                  <Td className="text-right">
                    {(canUpdate || canDelete) && (
                      <div className="flex justify-end gap-1.5">
                        {canUpdate && p.status !== "ATTENDED" && <ActionButton action={setParticipantStatus} fields={{ id: p.id, status: "ATTENDED" }} label="Hadir" variant="success" />}
                        {canUpdate && p.status !== "REGISTERED" && <ActionButton action={setParticipantStatus} fields={{ id: p.id, status: "REGISTERED" }} label="Reset" />}
                        {canUpdate && p.status !== "CANCELLED" && <ActionButton action={setParticipantStatus} fields={{ id: p.id, status: "CANCELLED" }} label="Batal" variant="ghost" confirm="Batalkan peserta ini?" />}
                        {canDelete && (
                          <ActionButton
                            action={deleteParticipant}
                            fields={{ id: p.id }}
                            label={<Trash2 className="h-3.5 w-3.5" />}
                            title="Hapus peserta"
                            variant="danger"
                            confirm={`Hapus peserta "${p.name}" dari daftar event?${p.ticketCode ? ` Tiket ${p.ticketCode} & pembayarannya tidak ikut dibatalkan.` : ""} Tindakan ini tidak bisa dibatalkan.`}
                            confirmLabel="Hapus"
                          />
                        )}
                      </div>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath={`/admin/events/${event.id}/peserta`} />
      </Card>
    </>
  );
}
