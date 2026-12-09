import { prisma } from "@/lib/db";
import { rupiah } from "@/lib/format";
import { getEmailSettings, sendNotifEmail } from "@/lib/mail";
import { getWaSettings } from "@/lib/wa-notif";
import { getWaSnapshot, sendWaText } from "@/lib/whatsapp";

/**
 * Notifikasi pesanan/pembayaran (WhatsApp + email):
 *  - admin: bukti bayar diunggah, pembayaran lunas
 *  - pembeli & affiliate: invoice kedaluwarsa (24 jam tanpa pembayaran)
 * Semua fungsi aman dipanggil "fire and forget": tidak pernah melempar error.
 */

export const PAY_WINDOW_MS = 24 * 3600 * 1000;
const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100").replace(/\/+$/, "");

async function adminTargets() {
  const [wa, mail] = await Promise.all([getWaSettings(), getEmailSettings()]);
  return { waOn: wa.enabled && wa.numbers.length > 0 && getWaSnapshot().status === "connected", waNumbers: wa.numbers, emails: mail.adminEmails };
}

async function sendWa(numbers: string[], text: string) {
  try {
    const wa = await getWaSettings();
    if (!wa.enabled || numbers.length === 0 || getWaSnapshot().status !== "connected") return;
    await sendWaText(numbers, text);
  } catch (e) {
    console.error("[order-notif] WA gagal:", e instanceof Error ? e.message : e);
  }
}

/** Penanda "sudah dikabari" agar satu kejadian tidak dikirim dua kali. */
async function claim(key: string) {
  try {
    await prisma.setting.create({ data: { key, value: new Date().toISOString() } });
    return true;
  } catch {
    return false; // sudah ada
  }
}

const itemOf = (o: { product: { name: string } | null; ticketType: { name: string; event: { name: string } } | null; type: string }) =>
  o.product?.name ?? (o.ticketType ? `${o.ticketType.event.name} — ${o.ticketType.name}` : o.type);

const include = {
  product: { select: { name: true } },
  ticketType: { select: { name: true, event: { select: { name: true } } } },
  affiliate: { select: { name: true, whatsapp: true, email: true } },
} as const;

/** Admin: pelanggan baru mengunggah bukti pembayaran. */
export async function notifyAdminProofUploaded(orderNo: string) {
  try {
    const o = await prisma.order.findUnique({ where: { orderNo }, include });
    if (!o) return;
    const t = await adminTargets();
    const link = `${appUrl()}/admin/payments?status=PENDING_VERIFICATION`;
    const body = `Pelanggan: ${o.customerName}\nInvoice: ${o.orderNo}\nItem: ${itemOf(o)}\nNominal: ${rupiah(o.totalAmount)}${o.affiliate ? `\nAffiliate: ${o.affiliate.name}` : ""}`;
    if (t.waOn) await sendWa(t.waNumbers, `*Bukti pembayaran masuk* 🧾\n\n${body}\n\nVerifikasi di:\n${link}`);
    if (t.emails.length) await sendNotifEmail(t.emails, `Bukti pembayaran masuk — ${o.orderNo}`, "Bukti pembayaran perlu diverifikasi", "Admin", `${body}\n\nSilakan cek bukti transfer dan verifikasi pembayaran.`, { label: "Verifikasi pembayaran", url: link });
  } catch (e) {
    console.error("[order-notif] proof:", e instanceof Error ? e.message : e);
  }
}

/** Admin: pembayaran sudah lunas. Dipanggil terlambat beberapa detik dari markOrderPaid; hanya jalan bila order benar-benar PAID. */
export async function notifyAdminPaid(orderId: number) {
  try {
    const o = await prisma.order.findUnique({ where: { id: orderId }, include });
    if (!o || o.status !== "PAID") return;
    if (!(await claim(`notif_paid_${o.id}`))) return;
    const t = await adminTargets();
    const link = `${appUrl()}/admin/sales/${o.id}`;
    const body = `Pelanggan: ${o.customerName}\nInvoice: ${o.orderNo}\nItem: ${itemOf(o)}\nNominal: ${rupiah(o.totalAmount)}${o.affiliate ? `\nAffiliate: ${o.affiliate.name}` : ""}`;
    if (t.waOn) await sendWa(t.waNumbers, `*Pembayaran lunas* ✅\n\n${body}\n\nDetail:\n${link}`);
    if (t.emails.length) await sendNotifEmail(t.emails, `Pembayaran lunas — ${o.orderNo}`, "Pembayaran lunas", "Admin", body, { label: "Lihat pesanan", url: link });
  } catch (e) {
    console.error("[order-notif] paid:", e instanceof Error ? e.message : e);
  }
}

/**
 * Invoice yang lewat 24 jam tanpa pembayaran: kabari pembeli & affiliate (WA + email), sekali per invoice.
 * Status order tidak diubah. Hanya invoice yang kedaluwarsa dalam 3 hari terakhir.
 */
export async function processExpiredOrders() {
  try {
    const now = Date.now();
    const rows = await prisma.order.findMany({
      where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now - PAY_WINDOW_MS), gt: new Date(now - 3 * 24 * 3600 * 1000) } },
      include,
      take: 50,
    });
    for (const o of rows) {
      if (!(await claim(`notif_expired_${o.id}`))) continue;
      const link = `${appUrl()}/bayar/${encodeURIComponent(o.orderNo)}`;
      const item = itemOf(o);
      const base = `Invoice ${o.orderNo} (${item}, ${rupiah(o.totalAmount)}) belum dibayar dalam 24 jam sehingga batas waktu pembayarannya telah berakhir.`;

      // Pembeli
      const buyerMsg = `Halo ${o.customerName},\n\n${base}\nJika Anda sudah transfer, hubungi admin. Jika belum, silakan lakukan pemesanan ulang.`;
      await sendWa(o.customerWhatsapp ? [o.customerWhatsapp] : [], `*Batas waktu pembayaran berakhir* ⏰\n\n${buyerMsg}\n\n${link}`);
      if (o.customerEmail) await sendNotifEmail(o.customerEmail, `Batas waktu pembayaran berakhir — ${o.orderNo}`, "Batas waktu pembayaran berakhir", o.customerName, buyerMsg, { label: "Lihat invoice", url: link });

      // Affiliate pemilik pesanan
      if (o.affiliate) {
        const affMsg = `Halo ${o.affiliate.name},\n\nPesanan dari ${o.customerName} tidak dibayar hingga batas waktu. ${base}`;
        await sendWa(o.affiliate.whatsapp ? [o.affiliate.whatsapp] : [], `*Pesanan pelanggan Anda kedaluwarsa* ⏰\n\n${affMsg}`);
        if (o.affiliate.email) await sendNotifEmail(o.affiliate.email, `Pesanan kedaluwarsa — ${o.orderNo}`, "Pesanan pelanggan kedaluwarsa", o.affiliate.name, affMsg);
      }
    }
  } catch (e) {
    console.error("[order-notif] expired:", e instanceof Error ? e.message : e);
  }
}
