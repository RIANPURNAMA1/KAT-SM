import { notFound } from "next/navigation";
import { CheckCircle2, Clock, XCircle, Hourglass, CreditCard, Landmark, Lock, ShieldCheck, MessageCircle } from "lucide-react";
import { parseBanks } from "@/lib/bank";
import { CopyChip } from "./CopyChip";
import { Countdown } from "./Countdown";
import { BankLogo } from "@/components/public/BankLogo";
import { HelpButton } from "@/components/public/HelpButton";
import { prisma } from "@/lib/db";
import { fmtDateTime, rupiah } from "@/lib/format";
import { gatewayProvider } from "@/lib/services/payment";
import { nominalTransfer, pastikanKodeUnik } from "@/lib/kode-unik";
import { Logo } from "@/components/shell/Logo";
import { Alert, btnClass } from "@/components/ui";
import { ORDER_TYPE_LABEL } from "@/components/f2/helpers";
import { payWithGatewayAction } from "./actions";
import { ProofForm } from "./ProofForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoice Pembayaran", robots: { index: false } };

const STATUS_VIEW: Record<string, { icon: typeof Clock; title: string; text: string; cls: string }> = {
  PENDING_PAYMENT: { icon: Clock, title: "Menunggu pembayaran", text: "Silakan lakukan pembayaran sesuai nominal di bawah ini.", cls: "bg-amber-50 text-amber-700" },
  PENDING_VERIFICATION: { icon: Hourglass, title: "Menunggu verifikasi admin", text: "Bukti pembayaran Anda telah kami terima dan sedang diverifikasi oleh tim kami. Status akan diperbarui setelah dikonfirmasi.", cls: "bg-violet-50 text-violet-700" },
  PAID: { icon: CheckCircle2, title: "Pembayaran berhasil", text: "Pembayaran Anda telah kami terima dan terverifikasi.", cls: "bg-emerald-50 text-emerald-700" },
  CANCELLED: { icon: XCircle, title: "Invoice dibatalkan", text: "Invoice ini sudah dibatalkan. Hubungi admin bila ada pertanyaan.", cls: "bg-rose-50 text-rose-700" },
  FAILED: { icon: XCircle, title: "Pembayaran gagal", text: "Pembayaran tidak berhasil. Hubungi admin untuk bantuan.", cls: "bg-rose-50 text-rose-700" },
  REFUNDED: { icon: XCircle, title: "Pembayaran di-refund", text: "Dana untuk invoice ini telah dikembalikan.", cls: "bg-slate-100 text-slate-700" },
};

export default async function InvoicePage({ params, searchParams }: {
  params: Promise<{ orderNo: string }>;
  searchParams: Promise<{ gateway_error?: string }>;
}) {
  const { orderNo } = await params;
  const { gateway_error } = await searchParams;
  const order = await prisma.order.findUnique({
    where: { orderNo: decodeURIComponent(orderNo) },
    include: {
      product: { select: { name: true } },
      ticketType: { select: { name: true, event: { select: { id: true, name: true, startAt: true, location: true, groupUrl: true } } } },
      payments: { where: { method: "MANUAL" }, orderBy: { createdAt: "desc" }, take: 1 },
      ticketSales: { select: { ticketCode: true, quantity: true } },
    },
  });
  if (!order) notFound();

  // Kode unik transfer manual (bila diaktifkan di Pengaturan), dibuat sekali per invoice yang masih menunggu.
  if (order.status === "PENDING_PAYMENT" && !order.kodeUnik) order.kodeUnik = await pastikanKodeUnik(order.id);
  const bayarManual = nominalTransfer(order);
  const settings = await prisma.setting.findMany({ where: { key: { in: ["bank_accounts", "payment_instructions", "company_name", "cs_whatsapp", "wa_notif_numbers", "buyer_group_url"] } } });
  const s: Record<string, string> = Object.fromEntries(settings.map((x) => [x.key, x.value]));
  const banks = parseBanks(s.bank_accounts);
  const csWa = (s.cs_whatsapp || (s.wa_notif_numbers ?? "").split(/[\n,;]+/)[0] || "").replace(/\D/g, "").replace(/^0/, "62");
  const view = STATUS_VIEW[order.status] ?? STATUS_VIEW.PENDING_PAYMENT;
  const Icon = view.icon;
  const deadline = order.createdAt.getTime() + 24 * 3600 * 1000;
  const expired = order.status === "PENDING_PAYMENT" && Date.now() > deadline;
  const groupUrl = order.ticketType?.event.groupUrl || s.buyer_group_url || "";
  const verifying = order.status === "PENDING_VERIFICATION";
  const canPay = !expired && (order.status === "PENDING_PAYMENT" || order.status === "PENDING_VERIFICATION");
  const last = order.payments[0];
  const lastRejected = last && last.status === "REJECTED" && order.status === "PENDING_PAYMENT" ? last : null;
  const gateway = gatewayProvider();
  const backHref = order.type === "TICKET_QUOTA" && order.ticketType ? `/member/events/${order.ticketType.event.id}` : undefined;
  const item = order.product?.name ?? (order.ticketType ? `${order.ticketType.event.name} — ${order.ticketType.name}` : ORDER_TYPE_LABEL[order.type]);

  const steps = ["Pesanan dibuat", "Pembayaran", "Verifikasi", "Selesai"];
  const stepIdx = order.status === "PAID" ? 3 : order.status === "PENDING_VERIFICATION" ? 2 : order.status === "PENDING_PAYMENT" ? 1 : 0;
  const dead = ["CANCELLED", "FAILED", "REFUNDED"].includes(order.status);

  return (
    <div className="min-h-screen bg-slate-50/80">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <Logo />
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500"><Lock className="h-3.5 w-3.5 text-emerald-600" /> Pembayaran aman</span>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
        {!dead && (
          <ol className="mb-6 flex items-center justify-center gap-2 text-xs sm:mb-8 sm:gap-3 sm:text-sm">
            {steps.map((t, i) => (
              <li key={t} className="flex items-center gap-2 sm:gap-3">
                <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${i < stepIdx ? "bg-emerald-500 text-white" : i === stepIdx ? "bg-primary text-white" : "bg-slate-200 text-slate-500"}`}>
                  {i < stepIdx ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                </span>
                <span className={`hidden sm:inline ${i === stepIdx ? "font-semibold text-slate-900" : "text-slate-500"}`}>{t}</span>
                {i < steps.length - 1 && <span className={`h-px w-5 sm:w-10 ${i < stepIdx ? "bg-emerald-400" : "bg-slate-300"}`} />}
              </li>
            ))}
          </ol>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Kiri: pembayaran */}
          <div className="space-y-5">
            <div className={`flex items-start gap-3 rounded-lg px-4 py-4 sm:px-5 ${view.cls}`}>
              <Icon className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold">{view.title}</p>
                <p className="text-sm opacity-90">{view.text}</p>
              </div>
            </div>

            {order.status === "PENDING_PAYMENT" && !expired && <Countdown deadline={deadline} />}
            {expired && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                <p className="font-semibold">Batas waktu pembayaran (24 jam) telah berakhir</p>
                <p className="mt-1">Invoice ini tidak dapat dibayar lagi. Silakan buat pesanan baru atau hubungi admin bila Anda sudah melakukan transfer.</p>
              </div>
            )}

            {order.status === "PAID" && order.ticketSales.length > 0 && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
                <p className="font-semibold">Kode tiket Anda</p>
                {order.ticketSales.map((t) => (
                  <p key={t.ticketCode} className="mt-1 font-mono text-base font-bold">{t.ticketCode} <span className="text-xs font-normal">({t.quantity} tiket)</span></p>
                ))}
              </div>
            )}

            {canPay && (
              <>
                {gateway_error && <Alert tone="red">Gagal membuat pembayaran online. Silakan coba lagi atau gunakan transfer manual.</Alert>}
                {lastRejected && <Alert tone="red">Bukti sebelumnya ditolak{lastRejected.rejectReason ? `: ${lastRejected.rejectReason}` : ""}. Silakan unggah ulang.</Alert>}

                {verifying && (
                  <section className="rounded-lg border border-violet-200 bg-white p-5 shadow-sm sm:p-6">
                    <h2 className="text-base font-bold text-slate-900">Bukti pembayaran terkirim</h2>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">Tim kami sedang memeriksa bukti transfer Anda. Anda tidak perlu mengirim ulang; status halaman ini akan berubah setelah dikonfirmasi.</p>
                    <button type="button" disabled className="mt-4 inline-flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-violet-100 text-sm font-semibold text-violet-700"><Hourglass className="h-4 w-4" /> Menunggu verifikasi admin</button>
                    {!backHref && groupUrl && (
                      <a href={groupUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-semibold text-white hover:bg-emerald-600"><MessageCircle className="h-4 w-4" /> Gabung grup WhatsApp</a>
                    )}
                    <p className="mt-3 text-center text-xs text-slate-500">Salah mengirim bukti? Hubungi CS lewat tombol <b>Butuh bantuan?</b> di pojok kanan bawah.</p>
                  </section>
                )}
                {!verifying && (
                <>
                <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h2 className="text-base font-bold text-slate-900">Metode pembayaran</h2>

                  {gateway && order.status === "PENDING_PAYMENT" && (
                    <form action={payWithGatewayAction} className="mt-4">
                      <input type="hidden" name="orderNo" value={order.orderNo} />
                      <button className={btnClass("primary", "lg", "w-full")}><CreditCard className="h-4 w-4" /> Bayar Online (VA / e-Wallet / QRIS)</button>
                      <p className="mt-3 text-center text-xs text-slate-400">atau transfer manual ke salah satu rekening di bawah</p>
                    </form>
                  )}

                  <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-800"><Landmark className="h-4 w-4 text-primary" /> Transfer bank manual</div>
                  <ul className="mt-3 space-y-3">
                    {banks.map((b, i) => (
                      <li key={i} className="rounded-lg border border-slate-200 p-4 sm:flex sm:items-center sm:gap-4">
                        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                          <BankLogo bank={b.bank} />
                          <div className="min-w-0 flex-1">
                            <p className="break-all font-mono text-lg font-bold tracking-wide text-slate-900">{b.number || "-"}</p>
                            {b.holder && <p className="truncate text-xs text-slate-500">a.n. {b.holder}</p>}
                          </div>
                        </div>
                        {b.number && <div className="mt-3 sm:mt-0"><CopyChip text={b.number.replace(/\D/g, "")} label="Salin no. rek" /></div>}
                      </li>
                    ))}
                    {banks.length === 0 && <li className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">Rekening belum diatur. Hubungi admin.</li>}
                  </ul>

                  <div className="mt-4 flex flex-col gap-3 rounded-lg bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">Nominal transfer{order.kodeUnik > 0 ? " (wajib persis, termasuk kode unik)" : ""}</p>
                      <p className="text-lg font-bold text-primary">
                        {order.kodeUnik > 0 && order.totalAmount % 1000 === 0
                          ? <>{rupiah(bayarManual).slice(0, -String(order.kodeUnik).length)}<span className="rounded bg-amber-100 px-0.5 text-amber-700">{rupiah(bayarManual).slice(-String(order.kodeUnik).length)}</span></>
                          : rupiah(bayarManual)}
                      </p>
                      {order.kodeUnik > 0 && <p className="text-[11px] text-slate-500">Total {rupiah(order.totalAmount)} + kode unik {rupiah(order.kodeUnik)} — memudahkan kami mencocokkan transfer Anda.</p>}
                    </div>
                    <CopyChip text={String(Math.round(bayarManual))} label="Salin nominal" />
                  </div>
                  {s.payment_instructions && <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-500">{s.payment_instructions}</p>}
                </section>

                <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <ProofForm
                    orderNo={order.orderNo}
                    defaultName={order.customerName}
                    groupUrl={backHref ? "" : groupUrl}
                    backHref={backHref}
                    backLabel={backHref ? "Kembali ke event" : undefined}
                  />
                </section>
                </>
                )}
              </>
            )}
          </div>

          {/* Kanan: ringkasan pesanan */}
          <aside className="lg:sticky lg:top-6">
            <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">Ringkasan pesanan</h2>
                <p className="mt-0.5 font-mono text-xs text-slate-500">{order.orderNo}</p>
              </div>
              <div className="space-y-3 px-5 py-4 text-sm">
                <div>
                  <p className="font-semibold leading-snug text-slate-900">{item}</p>
                  {order.quantity > 1 && <p className="text-xs text-slate-500">Jumlah: {order.quantity}</p>}
                  {order.ticketType && <p className="mt-1 text-xs text-slate-500">{fmtDateTime(order.ticketType.event.startAt)}{order.ticketType.event.location ? ` · ${order.ticketType.event.location}` : ""}</p>}
                </div>
                <div className="space-y-1.5 border-t border-slate-100 pt-3">
                  <Row k="Harga" v={rupiah(order.grossAmount)} />
                  {order.discount > 0 && <Row k="Diskon" v={`-${rupiah(order.discount)}`} />}
                  {order.kodeUnik > 0 && <Row k="Kode unik (transfer manual)" v={`+${rupiah(order.kodeUnik)}`} />}
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="font-semibold text-slate-900">Total</span>
                  <span className="text-xl font-bold text-primary">{rupiah(order.totalAmount)}</span>
                </div>
              </div>
              <div className="space-y-1.5 rounded-b-lg bg-slate-50 px-5 py-4 text-xs">
                <Row k="Atas nama" v={order.customerName} />
                <Row k="Dibuat" v={fmtDateTime(order.createdAt)} />
              </div>
            </div>
            <p className="mt-4 flex items-start gap-2 px-1 text-xs leading-relaxed text-slate-500"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Simpan tautan halaman ini untuk memantau status pembayaran Anda. Verifikasi dilakukan oleh tim {s.company_name ?? "KAT SM"}.</p>
          </aside>
        </div>
      </div>
      <HelpButton wa={csWa} company={s.company_name ?? "KAT SM"} topic={`invoice ${order.orderNo}`} code={order.orderNo} />
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{k}</span>
      <span className="text-right font-medium text-slate-800">{v}</span>
    </div>
  );
}
