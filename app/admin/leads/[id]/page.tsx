import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, rupiah } from "@/lib/format";
import { FOLLOW_UP_LABEL, LEAD_PAY_LABEL } from "@/lib/services/lead";
import { ORDER_STATUS_LABEL } from "@/lib/services/order";
import { Card, CardHeader, CardBody, DescList, PageHeader, StatusBadge, Select, Textarea, Table, THead, Th, Td, EmptyRow, Badge, LinkButton } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { SOURCE_LABEL } from "@/components/f2/helpers";
import { addLeadNoteAction, updateFollowUpAction, updateLeadNotesAction } from "../actions";

export const metadata = { title: "Detail Lead" };

const ACTIVITY_TONE: Record<string, "blue" | "green" | "amber" | "violet" | "slate"> = {
  CREATED: "blue", STATUS_CHANGED: "violet", NOTE: "slate", PAYMENT: "green", ORDER: "amber",
};

export default async function LeadDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("lead");
  const id = parseInt((await params).id, 10);
  if (!id) notFound();
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      product: true,
      affiliate: true,
      referralVisit: true,
      activities: { orderBy: { createdAt: "desc" } },
      orders: { orderBy: { createdAt: "desc" } },
      bpBookings: { include: { schedule: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!lead) notFound();
  const canUpdate = can(admin, "lead", "update");
  const v = lead.referralVisit;

  return (
    <>
      <PageHeader
        title={lead.name}
        subtitle={<>Lead #{lead.id} · {lead.product.code} · masuk {fmtDateTime(lead.createdAt)}</>}
        back={{ href: "/admin/leads", label: "Daftar leads" }}
        actions={
          <>
            <StatusBadge status={lead.followUpStatus} label={FOLLOW_UP_LABEL[lead.followUpStatus]} />
            <StatusBadge status={lead.paymentStatus} label={`Bayar: ${LEAD_PAY_LABEL[lead.paymentStatus]}`} />
            <LinkButton href={`https://wa.me/${lead.whatsapp}`} target="_blank" variant="success" size="sm">Chat WhatsApp</LinkButton>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card>
            <CardHeader title="Data Lead" />
            <CardBody>
              <DescList
                items={[
                  ["Nama", lead.name],
                  ["WhatsApp", `+${lead.whatsapp}`],
                  ["Email", lead.email ?? "-"],
                  ["Kota", lead.city ?? "-"],
                  ["Produk", `${lead.product.code} — ${lead.product.name}`],
                  ["Sumber", SOURCE_LABEL[lead.source] ?? lead.source],
                  ["Ref. eksternal", lead.externalRef ?? "-"],
                  ["Tanggal daftar", fmtDateTime(lead.createdAt)],
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Atribusi Affiliate" subtitle="Aturan atribusi disimpan per lead agar perubahan kebijakan tidak mengubah data lama." />
            <CardBody>
              <DescList
                items={[
                  ["Affiliate sumber", lead.affiliate ? <Link className="text-brand-600 hover:underline" href={`/admin/affiliates/${lead.affiliate.id}`}>{lead.affiliate.name} ({lead.affiliate.code})</Link> : "Tidak ada (langsung ke pusat)"],
                  ["Kode referral", lead.referralCode ?? "-"],
                  ["Aturan atribusi", <Badge key="r" tone="blue">{lead.attributionRule}</Badge>],
                  ["Visitor ID (pseudonim)", <span key="v" className="font-mono text-xs">{lead.visitorId ?? "-"}</span>],
                  ["Kunjungan referral", v ? `#${v.id} · ${fmtDateTime(v.createdAt)}` : "-"],
                  ["Landing page", v?.landingPage ?? "-"],
                  ["UTM source / campaign", v ? `${v.utmSource ?? "-"} / ${v.utmCampaign ?? "-"}` : "-"],
                  ["Perangkat", v?.deviceCategory ?? "-"],
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Order Terkait" />
            <Table className="mt-3">
              <THead><tr><Th>No. Order</Th><Th>Total</Th><Th>Status</Th><Th>Dibuat</Th><Th>Lunas</Th></tr></THead>
              <tbody>
                {lead.orders.length === 0 && <EmptyRow colSpan={5} text="Belum ada order." />}
                {lead.orders.map((o) => (
                  <tr key={o.id}>
                    <Td><Link href={`/admin/sales/${o.id}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline">{o.orderNo}</Link></Td>
                    <Td>{rupiah(o.totalAmount)}</Td>
                    <Td><StatusBadge status={o.status} label={ORDER_STATUS_LABEL[o.status]} /></Td>
                    <Td className="text-xs">{fmtDateTime(o.createdAt)}</Td>
                    <Td className="text-xs">{fmtDateTime(o.paidAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>

          <Card>
            <CardHeader title="Business Presentation" />
            <Table className="mt-3">
              <THead><tr><Th>Jadwal</Th><Th>Tanggal</Th><Th>Status</Th><Th>Hasil</Th></tr></THead>
              <tbody>
                {lead.bpBookings.length === 0 && <EmptyRow colSpan={4} text="Belum ada booking presentasi." />}
                {lead.bpBookings.map((b) => (
                  <tr key={b.id}>
                    <Td>{b.schedule.title}</Td>
                    <Td className="text-xs">{fmtDateTime(b.schedule.startAt)}</Td>
                    <Td><StatusBadge status={b.status} /></Td>
                    <Td>{b.result ? <StatusBadge status={b.result} /> : "-"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>

        <div className="space-y-5">
          {canUpdate && (
            <Card>
              <CardHeader title="Follow-up" />
              <CardBody className="space-y-4">
                <ActionForm action={updateFollowUpAction} className="flex gap-2">
                  <input type="hidden" name="id" value={lead.id} />
                  <Select name="status" defaultValue={lead.followUpStatus}>
                    {Object.entries(FOLLOW_UP_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </Select>
                  <SubmitButton>Ubah</SubmitButton>
                </ActionForm>
                <ActionForm action={addLeadNoteAction} resetOnSuccess className="space-y-2">
                  <input type="hidden" name="id" value={lead.id} />
                  <Textarea name="note" placeholder="Catatan follow-up (hasil telepon, chat, dsb)..." required />
                  <SubmitButton variant="secondary" className="w-full">Tambah catatan</SubmitButton>
                </ActionForm>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Catatan Admin" />
            <CardBody>
              {canUpdate ? (
                <ActionForm action={updateLeadNotesAction} className="space-y-2">
                  <input type="hidden" name="id" value={lead.id} />
                  <Textarea name="notes" defaultValue={lead.notes ?? ""} placeholder="Catatan internal tentang lead ini" />
                  <SubmitButton variant="secondary" className="w-full">Simpan</SubmitButton>
                </ActionForm>
              ) : (
                <p className="whitespace-pre-wrap text-sm text-slate-600">{lead.notes || "-"}</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Riwayat Aktivitas" subtitle={`${lead.activities.length} aktivitas`} />
            <CardBody>
              <ol className="relative space-y-4 border-l border-slate-200 pl-5">
                {lead.activities.map((a) => (
                  <li key={a.id} className="relative">
                    <span className="absolute -left-[26px] top-1 h-3 w-3 rounded-full border-2 border-white bg-brand-400 ring-1 ring-brand-200" />
                    <div className="flex items-center gap-2">
                      <Badge tone={ACTIVITY_TONE[a.type] ?? "slate"}>{a.type.replace(/_/g, " ")}</Badge>
                      <span className="text-[11px] text-slate-400">{fmtDateTime(a.createdAt)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{a.note}</p>
                    {a.actorName && <p className="text-[11px] text-slate-400">oleh {a.actorName}</p>}
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
