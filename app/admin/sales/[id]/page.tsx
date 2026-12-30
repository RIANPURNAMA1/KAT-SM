import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime, rupiah } from "@/lib/format";
import { ORDER_STATUS_LABEL, orderWithRelations } from "@/lib/services/order";
import { Card, CardHeader, CardBody, DescList, PageHeader, StatusBadge, Table, THead, Th, Td, EmptyRow, Badge, Alert, LinkButton } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { ORDER_TYPE_LABEL, PAYMENT_STATUS_LABEL } from "@/components/f2/helpers";
import { cancelOrderAction, markPaidAction, refundOrderAction } from "../actions";

export const metadata = { title: "Detail Order" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePage("sales");
  const id = parseInt((await params).id, 10);
  if (!id) notFound();
  const o = await orderWithRelations(id);
  if (!o) notFound();

  const open = o.status === "PENDING_PAYMENT" || o.status === "PENDING_VERIFICATION";
  const c = o.commission;

  return (
    <>
      <PageHeader
        title={o.orderNo}
        subtitle={<>{ORDER_TYPE_LABEL[o.type]} · dibuat {fmtDateTime(o.createdAt)}</>}
        back={{ href: "/admin/sales", label: "Daftar order" }}
        actions={
          <>
            <StatusBadge status={o.status} label={ORDER_STATUS_LABEL[o.status]} />
            <LinkButton href={`/bayar/${o.orderNo}`} target="_blank" variant="secondary" size="sm"><ExternalLink className="h-3.5 w-3.5" /> Halaman invoice</LinkButton>
            {open && can(admin, "payment", "verify") && (
              <ActionButton action={markPaidAction} fields={{ id: o.id }} label="Catat pembayaran lunas" variant="success" reasonPrompt="Catatan pembayaran (mis. transfer BCA a.n. ... tgl ...):" />
            )}
            {open && can(admin, "sales", "update") && (
              <ActionButton action={cancelOrderAction} fields={{ id: o.id }} label="Batalkan" variant="danger" reasonPrompt="Alasan pembatalan order:" />
            )}
            {o.status === "PAID" && can(admin, "payment", "approve") && (
              <ActionButton action={refundOrderAction} fields={{ id: o.id }} label="Refund" variant="danger" reasonPrompt="Alasan refund (komisi dibalik, peserta tiketnya dibatalkan):" />
            )}
          </>
        }
      />

      {o.status === "CANCELLED" && <div className="mb-4"><Alert tone="red">Dibatalkan {fmtDateTime(o.cancelledAt)} — {o.cancelReason}</Alert></div>}
      {o.status === "REFUNDED" && <div className="mb-4"><Alert tone="amber">Di-refund {fmtDateTime(o.refundedAt)} — {o.refundReason}</Alert></div>}

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card>
            <CardHeader title="Rincian Order" />
            <CardBody>
              <DescList
                items={[
                  ["Jenis", ORDER_TYPE_LABEL[o.type]],
                  ["Produk / Item", o.product ? `${o.product.code} — ${o.product.name}` : o.ticketType ? `${o.ticketType.event.name} · ${o.ticketType.name}` : "-"],
                  ["Jumlah", o.quantity],
                  ["Harga satuan", rupiah(o.unitPrice)],
                  ["Harga bruto", rupiah(o.grossAmount)],
                  ["Diskon", rupiah(o.discount)],
                  ["Total", <span key="t" className="text-base font-bold">{rupiah(o.totalAmount)}</span>],
                  ["Ref. eksternal (BDK)", o.externalRef ?? "-"],
                  ["Lunas", fmtDateTime(o.paidAt)],
                  ["Join program", o.joinedProgramAt ? fmtDateTime(o.joinedProgramAt) : "-"],
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Riwayat Pembayaran" />
            <Table className="mt-3">
              <THead><tr><Th>#</Th><Th>Metode</Th><Th className="text-right">Nominal</Th><Th>Status</Th><Th>Bukti / Ref</Th><Th>Diverifikasi</Th></tr></THead>
              <tbody>
                {o.payments.length === 0 && <EmptyRow colSpan={6} text="Belum ada pembayaran." />}
                {o.payments.map((p) => (
                  <tr key={p.id}>
                    <Td className="text-xs">#{p.id}<div className="text-slate-400">{fmtDateTime(p.createdAt)}</div></Td>
                    <Td><Badge tone={p.method === "GATEWAY" ? "violet" : "slate"}>{p.method === "GATEWAY" ? `Gateway${p.gatewayName ? ` · ${p.gatewayName}` : ""}` : "Manual"}</Badge></Td>
                    <Td className="text-right font-medium">{rupiah(p.amount)}</Td>
                    <Td>
                      <StatusBadge status={p.status} label={PAYMENT_STATUS_LABEL[p.status]} />
                      {p.rejectReason && <div className="mt-1 text-[11px] text-rose-500">{p.rejectReason}</div>}
                    </Td>
                    <Td className="text-xs">
                      {p.proofUrl ? <a href={p.proofUrl} target="_blank" className="text-brand-600 hover:underline">Lihat bukti</a> : p.gatewayRef ?? "-"}
                      {(p.senderName || p.bankName) && <div className="text-slate-400">{[p.senderName, p.bankName].filter(Boolean).join(" · ")}</div>}
                    </Td>
                    <Td className="text-xs">{p.verifiedByName ?? "-"}<div className="text-slate-400">{fmtDateTime(p.verifiedAt)}</div></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>

          {(o.ticketSales.length > 0 || o.quotaPurchase) && (
            <Card>
              <CardHeader title="Informasi Tiket" />
              <CardBody className="space-y-3">
                {o.quotaPurchase && (
                  <DescList
                    items={[
                      ["Kuota member", `${o.quotaPurchase.quantity} tiket`],
                      ["Sisa kuota", o.quotaPurchase.remaining],
                      ["Harga khusus / tiket", rupiah(o.quotaPurchase.unitCost)],
                      ["Status kuota", <StatusBadge key="s" status={o.quotaPurchase.status} />],
                    ]}
                  />
                )}
                {o.ticketSales.map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 px-4 py-3 text-sm">
                    <div>
                      <span className="font-mono font-semibold">{t.ticketCode}</span> · {t.quantity} tiket · <Badge tone={t.channel === "AFFILIATE" ? "blue" : "slate"}>{t.channel === "AFFILIATE" ? "Kuota member" : "Stok pusat"}</Badge>
                    </div>
                    <div className="text-xs text-slate-500">Margin affiliate: <span className="font-semibold text-slate-700">{rupiah(t.margin)}</span></div>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Pelanggan" />
            <CardBody>
              <DescList
                items={[
                  ["Nama", o.customerName],
                  ["WhatsApp", `+${o.customerWhatsapp}`],
                  ["Email", o.customerEmail ?? "-"],
                  ["Lead", o.lead ? <Link key="l" href={`/admin/leads/${o.lead.id}`} className="text-brand-600 hover:underline">Lead #{o.lead.id}</Link> : "-"],
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Member" />
            <CardBody>
              {o.affiliate ? (
                <DescList
                  items={[
                    ["Nama", <Link key="a" href={`/admin/affiliates/${o.affiliate.id}`} className="text-brand-600 hover:underline">{o.affiliate.name}</Link>],
                    ["Kode", o.affiliate.code ?? "-"],
                  ]}
                />
              ) : (
                <p className="text-sm text-slate-500">Order langsung ke pusat (tanpa atribusi member).</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Snapshot Komisi" subtitle="Disimpan saat komisi dihitung; tidak berubah jika aturan produk diubah." />
            <CardBody>
              {c ? (
                <DescList
                  items={[
                    ["Status", <StatusBadge key="s" status={c.status} />],
                    ["Dasar perhitungan", c.baseType === "GROSS" ? "Harga bruto" : "Harga setelah diskon"],
                    ["Nilai dasar", rupiah(c.baseAmount)],
                    ["Persentase", `${Number(c.percent)}%`],
                    ["Komisi", <span key="k" className="font-bold text-emerald-600">{rupiah(c.amount)}</span>],
                    ["Aturan atribusi", c.attributionRule],
                    ["Dihitung", fmtDateTime(c.createdAt)],
                    ...(c.reversedAt ? ([["Dibalik", `${fmtDateTime(c.reversedAt)} — ${c.reversalReason ?? ""}`]] as [string, string][]) : []),
                  ]}
                />
              ) : (
                <p className="text-sm text-slate-500">
                  {o.type !== "PRODUCT" ? "Order jenis ini tidak menghasilkan komisi." : !o.affiliateId ? "Tidak ada member — tidak ada komisi." : "Komisi dihitung otomatis setelah pembayaran valid (PAID)."}
                </p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
