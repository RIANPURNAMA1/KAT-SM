import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Users, UserCheck, Trophy } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, toLocalInput, number } from "@/lib/format";
import { BOOKING_RESULT_LABEL, BOOKING_STATUS_LABEL, BP_STATUS_LABEL, SEAT_STATUSES } from "@/lib/services/bp";
import { Card, CardHeader, DescList, EmptyRow, Field, Input, PageHeader, Select, StatCard, StatusBadge, Table, Td, Th, THead } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { addBooking, setBookingStatus, setScheduleStatus } from "../actions";
import { RescheduleModal, ResultModal, ScheduleModal } from "../Modals";

export const metadata = { title: "Detail Presentation" };

export default async function PresentationDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("bp");
  const { id } = await params;
  const s = await prisma.bpSchedule.findUnique({
    where: { id: Number(id) },
    include: { bookings: { orderBy: { createdAt: "asc" }, include: { affiliate: true, lead: true } } },
  });
  if (!s) notFound();
  const [affiliates, others] = await Promise.all([
    prisma.affiliate.findMany({ where: { status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true } }),
    prisma.bpSchedule.findMany({ where: { id: { not: s.id }, status: "SCHEDULED", startAt: { gte: new Date() } }, orderBy: { startAt: "asc" } }),
  ]);
  const canUpdate = can(admin, "bp", "update");
  const b = s.bookings;
  const seats = b.filter((x) => SEAT_STATUSES.includes(x.status)).length;
  const confirmed = b.filter((x) => x.status === "CONFIRMED" || x.status === "ATTENDED").length;
  const attended = b.filter((x) => x.status === "ATTENDED").length;
  const noShow = b.filter((x) => x.status === "NO_SHOW").length;
  const results = Object.keys(BOOKING_RESULT_LABEL).map((k) => [k, b.filter((x) => x.result === k).length] as const);
  const attendBase = attended + noShow;
  const rescheduleOptions = others.map((o) => ({ id: o.id, label: `${o.title} — ${fmtDateTime(o.startAt)}` }));

  return (
    <>
      <PageHeader
        title={s.title}
        subtitle={<span className="inline-flex items-center gap-2">{fmtDateTime(s.startAt)} WIB · <StatusBadge status={s.status} label={BP_STATUS_LABEL[s.status]} /></span>}
        back={{ href: "/admin/presentations", label: "Daftar jadwal" }}
        actions={
          canUpdate && (
            <>
              <ScheduleModal label="Ubah jadwal" s={{ id: s.id, title: s.title, startAtLocal: toLocalInput(s.startAt), isOnline: s.isOnline, location: s.location, meetingUrl: s.meetingUrl, officer: s.officer, capacity: s.capacity }} />
              {s.status === "SCHEDULED" && <ActionButton action={setScheduleStatus} fields={{ id: s.id, status: "DONE" }} label="Tandai selesai" variant="success" size="md" confirm="Tandai presentasi selesai?" />}
              {s.status === "SCHEDULED" && <ActionButton action={setScheduleStatus} fields={{ id: s.id, status: "CANCELLED" }} label="Batalkan" variant="danger" size="md" confirm="Batalkan jadwal ini?" />}
              {s.status !== "SCHEDULED" && <ActionButton action={setScheduleStatus} fields={{ id: s.id, status: "SCHEDULED" }} label="Aktifkan kembali" size="md" />}
            </>
          )
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Peserta aktif" value={`${seats} / ${s.capacity}`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Terkonfirmasi" value={number(confirmed)} tone="cyan" icon={<UserCheck className="h-5 w-5" />} />
        <StatCard label="Hadir" value={number(attended)} hint={attendBase ? `${((attended / attendBase) * 100).toFixed(0)}% tingkat kehadiran` : "Belum ada absensi"} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Bergabung" value={number(results.find(([k]) => k === "JOINED")?.[1] ?? 0)} tone="violet" icon={<Trophy className="h-5 w-5" />} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Informasi Jadwal" />
          <div className="p-5">
            <DescList
              items={[
                ["Waktu", `${fmtDateTime(s.startAt)} WIB`],
                ["Mode", s.isOnline ? "Online" : "Offline"],
                ["Lokasi / Platform", s.location ?? "-"],
                ["Link meeting", s.meetingUrl ? <a href={s.meetingUrl} target="_blank" className="text-brand-600 hover:underline">{s.meetingUrl}</a> : "-"],
                ["Petugas", s.officer],
                ["Kuota", number(s.capacity)],
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Hasil Presentasi" />
          <div className="space-y-2.5 p-5">
            {results.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between text-sm">
                <span className="text-slate-600">{BOOKING_RESULT_LABEL[k]}</span>
                <span className="font-semibold text-slate-900">{v}</span>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm">
              <span className="text-slate-600">Tidak hadir</span><span className="font-semibold text-slate-900">{noShow}</span>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="Peserta" subtitle={`${b.length} booking`} />
        {can(admin, "bp", "create") && s.status === "SCHEDULED" && (
          <ActionForm action={addBooking} resetOnSuccess className="grid gap-3 px-5 pt-4 md:grid-cols-6 md:items-end">
            <input type="hidden" name="scheduleId" value={s.id} />
            <Field label="Nama"><Input name="name" required /></Field>
            <Field label="WhatsApp"><Input name="whatsapp" required placeholder="08xxxxxxxxxx" /></Field>
            <Field label="Email"><Input name="email" type="email" /></Field>
            <Field label="Affiliate sumber">
              <Select name="affiliateId" defaultValue="">
                <option value="">— Tidak ada —</option>
                {affiliates.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
              </Select>
            </Field>
            <label className="flex h-10 items-center gap-2 text-xs text-slate-600"><input type="checkbox" name="linkLead" defaultChecked /> Hubungkan ke lead (cocokkan WA)</label>
            <SubmitButton variant="secondary">Tambah peserta</SubmitButton>
          </ActionForm>
        )}
        <Table className="mt-4">
          <THead><tr><Th>Peserta</Th><Th>Affiliate / Lead</Th><Th>Status</Th><Th>Hasil</Th><Th>Follow-up</Th><Th className="text-right">Aksi</Th></tr></THead>
          <tbody>
            {b.length === 0 && <EmptyRow colSpan={6} text="Belum ada peserta." />}
            {b.map((x) => (
              <tr key={x.id}>
                <Td><p className="font-medium text-slate-800">{x.name}</p><p className="text-xs text-slate-400">{x.whatsapp}{x.email ? ` · ${x.email}` : ""}</p></Td>
                <Td className="text-xs">
                  {x.affiliate ? <Link href={`/admin/affiliates/${x.affiliate.id}`} className="text-brand-600 hover:underline">{x.affiliate.code ?? x.affiliate.name}</Link> : <span className="text-slate-400">-</span>}
                  {x.lead && <Link href={`/admin/leads/${x.lead.id}`} className="block text-slate-500 hover:text-brand-600">Lead #{x.lead.id}</Link>}
                </Td>
                <Td><StatusBadge status={x.status} label={BOOKING_STATUS_LABEL[x.status]} /></Td>
                <Td>{x.result ? <StatusBadge status={x.result} label={BOOKING_RESULT_LABEL[x.result]} /> : <span className="text-xs text-slate-400">-</span>}</Td>
                <Td className="max-w-[220px] whitespace-pre-line text-xs text-slate-500">{x.followUpNote ?? ""}</Td>
                <Td className="text-right">
                  {canUpdate && x.status !== "RESCHEDULED" && (
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {x.status === "BOOKED" && <ActionButton action={setBookingStatus} fields={{ id: x.id, status: "CONFIRMED" }} label="Konfirmasi" variant="primary" />}
                      {x.status !== "ATTENDED" && x.status !== "CANCELLED" && <ActionButton action={setBookingStatus} fields={{ id: x.id, status: "ATTENDED" }} label="Hadir" variant="success" />}
                      {(x.status === "BOOKED" || x.status === "CONFIRMED") && <ActionButton action={setBookingStatus} fields={{ id: x.id, status: "NO_SHOW" }} label="Tidak hadir" />}
                      <ResultModal b={{ id: x.id, name: x.name, result: x.result, followUpNote: x.followUpNote }} />
                      <RescheduleModal b={{ id: x.id, name: x.name }} options={rescheduleOptions} />
                      {x.status !== "CANCELLED" && <ActionButton action={setBookingStatus} fields={{ id: x.id, status: "CANCELLED" }} label="Batal" variant="ghost" confirm="Batalkan booking ini?" />}
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
