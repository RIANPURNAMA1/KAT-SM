import { prisma, type Tx } from "./db";

export type NotifType =
  | "AFFILIATE_NEW" | "AFFILIATE_REVIEWED" | "PAYMENT_IN" | "PAYMENT_VERIFY"
  | "COMMISSION" | "TICKET_SOLD_OUT" | "EVENT_SOON" | "BP_NEW" | "LEAD_NEW"
  | "EVENT_PROPOSAL";

/** Notifikasi internal. Tidak pernah melempar error agar proses utama tidak gagal. */
export async function notify(type: NotifType, title: string, message: string, link?: string, tx?: Tx) {
  try {
    await (tx ?? prisma).notification.create({ data: { type, title, message, link } });
  } catch (e) {
    console.error("[notify]", e);
  }
}
