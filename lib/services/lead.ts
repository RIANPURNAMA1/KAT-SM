import { prisma } from "../db";
import { normalizeWa } from "../utils";
import { resolveAttribution, type AttributionMode } from "./tracking";
import { newOrderNo } from "./order";
import { notify } from "../notify";

export interface RegistrationInput {
  productId: number;
  name: string;
  whatsapp: string;
  email?: string | null;
  city?: string | null;
  visitorId?: string | null;
  referralCode?: string | null;
  source?: "LANDING_PAGE" | "BDK_WEBHOOK" | "MANUAL" | "EVENT";
  externalRef?: string | null;
  landingPageId?: number | null;
  createOrder?: boolean;
  grossAmount?: number;   // default: harga produk
  discount?: number;
  /** FIRST_TOUCH (bawaan) atau REGISTRATION_LINK: komisi ikut kode ref di form daftar. */
  attributionMode?: AttributionMode;
}

/**
 * LEAD-002/003/008 + SALES-001..004:
 * buat / pakai ulang lead (1 WA per produk), atribusikan ke affiliate, buat order bila diminta.
 * Lead yang sudah ada mempertahankan atribusi pertamanya (first touch).
 */
export async function registerLead(input: RegistrationInput) {
  const wa = normalizeWa(input.whatsapp);
  if (wa.length < 10 || wa.length > 15) throw new Error("Nomor WhatsApp tidak valid.");
  const product = await prisma.product.findUniqueOrThrow({ where: { id: input.productId } });
  const byLink = input.attributionMode === "REGISTRATION_LINK";
  const attribution = await resolveAttribution(product.id, input.visitorId ?? null, input.referralCode, input.attributionMode);

  const hasil = await prisma.$transaction(async (tx) => {
    let lead = await tx.lead.findUnique({ where: { productId_whatsapp: { productId: product.id, whatsapp: wa } } });
    let isNew = false;
    if (!lead) {
      isNew = true;
      lead = await tx.lead.create({
        data: {
          name: input.name.trim(),
          whatsapp: wa,
          email: input.email?.trim() || null,
          city: input.city?.trim() || null,
          productId: product.id,
          affiliateId: attribution?.affiliateId ?? null,
          referralVisitId: attribution?.visitId ?? null,
          referralCode: attribution?.code ?? input.referralCode?.toUpperCase() ?? null,
          ...(attribution ? { attributionRule: attribution.rule } : {}),
          visitorId: input.visitorId ?? null,
          source: input.source ?? "LANDING_PAGE",
          externalRef: input.externalRef ?? null,
          landingPageId: input.landingPageId ?? null,
        },
      });
      await tx.leadActivity.create({
        data: { leadId: lead.id, type: "CREATED", note: `Lead masuk dari ${input.source ?? "LANDING_PAGE"}${attribution ? ` via affiliate ${attribution.code}` : ""}.`, actorName: "SYSTEM" },
      });
      await notify("LEAD_NEW", "Lead baru", `${lead.name} mendaftar ${product.code}${attribution ? ` (ref ${attribution.code})` : ""}.`, `/admin/leads/${lead.id}`, tx);
    } else {
      // Duplikat: perbarui data kontak, atribusi tidak berubah kecuali sebelumnya kosong.
      lead = await tx.lead.update({
        where: { id: lead.id },
        data: {
          name: input.name.trim() || lead.name,
          email: input.email?.trim() || lead.email,
          ...(lead.affiliateId == null && attribution
            ? { affiliateId: attribution.affiliateId, referralVisitId: attribution.visitId, referralCode: attribution.code }
            : {}),
        },
      });
      await tx.leadActivity.create({ data: { leadId: lead.id, type: "NOTE", note: "Mendaftar ulang (duplikat digabung).", actorName: "SYSTEM" } });
    }

    let order = null;
    let orderBaru = false;
    if (input.createOrder !== false) {
      // Jangan buat order ganda bila masih ada order aktif yang belum lunas.
      order = input.externalRef
        ? await tx.order.findUnique({ where: { externalRef: input.externalRef } })
        : await tx.order.findFirst({ where: { leadId: lead.id, type: "PRODUCT", status: { in: ["PENDING_PAYMENT", "PENDING_VERIFICATION"] } } });
      if (!order) {
        const gross = input.grossAmount ?? product.price;
        const discount = Math.max(0, Math.min(gross, input.discount ?? 0));
        order = await tx.order.create({
          data: {
            orderNo: newOrderNo("PRODUCT"),
            type: "PRODUCT",
            leadId: lead.id,
            // Mode link pendaftaran: order (dan komisinya) milik affiliate link pendaftaran ini,
            // walau lead dengan WA yang sama dulu datang lewat affiliate lain.
            affiliateId: byLink && attribution ? attribution.affiliateId : lead.affiliateId,
            productId: product.id,
            quantity: 1,
            unitPrice: gross,
            grossAmount: gross,
            discount,
            totalAmount: gross - discount,
            customerName: lead.name,
            customerWhatsapp: lead.whatsapp,
            customerEmail: lead.email,
            externalRef: input.externalRef ?? null,
          },
        });
        orderBaru = true;
        await tx.leadActivity.create({ data: { leadId: lead.id, type: "ORDER", note: `Order ${order.orderNo} dibuat (Rp${order.totalAmount.toLocaleString("id-ID")}).`, actorName: "SYSTEM" } });
      }
    }
    return { lead, order, isNew, orderBaru };
  });

  // Kabari member pemilik link lewat WhatsApp (setelah transaksi selesai; tidak menahan respons).
  // Penerima = pemilik order (mode link pendaftaran bisa berbeda dari pemilik lead), selain itu pemilik lead.
  const penerima = hasil.order?.affiliateId ?? hasil.lead.affiliateId;
  if (penerima && (hasil.isNew || hasil.orderBaru)) {
    void import("../member-wa").then((m) => m.kabariLeadBaru(hasil.lead.id, penerima)).catch(() => {});
  }
  return { lead: hasil.lead, order: hasil.order, isNew: hasil.isNew };
}

export const FOLLOW_UP_LABEL: Record<string, string> = {
  NEW: "Baru", CONTACTED: "Dihubungi", INTERESTED: "Tertarik", FOLLOW_UP: "Follow Up",
  NOT_INTERESTED: "Tidak Tertarik", CONVERTED: "Konversi",
};
export const LEAD_PAY_LABEL: Record<string, string> = {
  UNPAID: "Belum Bayar", PENDING: "Menunggu", PAID: "Lunas", FAILED: "Gagal", REFUNDED: "Refund",
};
