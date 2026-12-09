"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { fail, type ActionState } from "@/lib/action";
import { optStr, str, toInt } from "@/lib/utils";
import { registerLead } from "@/lib/services/lead";
import { VISITOR_COOKIE } from "@/lib/services/tracking";

/** LEAD-002 + SALES-001/002: formulir landing page produk → lead + order → invoice. */
export async function submitLandingLead(_: ActionState, fd: FormData): Promise<ActionState> {
  let orderNo: string | null = null;
  try {
    if (str(fd.get("website"))) throw new Error("Permintaan ditolak."); // honeypot anti-bot
    const page = await prisma.landingPage.findUnique({ where: { id: toInt(fd.get("landingPageId")) }, include: { product: true } });
    if (!page || page.status !== "PUBLISHED") throw new Error("Halaman belum dipublikasikan — formulir tidak dapat dikirim.");
    if (!page.product || page.product.status !== "ACTIVE") throw new Error("Produk sedang tidak menerima pendaftaran.");
    const name = str(fd.get("name"));
    if (name.length < 2) throw new Error("Nama wajib diisi.");
    if (fd.get("agree") !== "on") throw new Error("Anda harus menyetujui syarat & ketentuan.");
    const visitorId = (await cookies()).get(VISITOR_COOKIE)?.value ?? null;
    const { order } = await registerLead({
      productId: page.product.id,
      name,
      whatsapp: str(fd.get("whatsapp")),
      email: optStr(fd.get("email")),
      city: optStr(fd.get("city")),
      visitorId,
      referralCode: optStr(fd.get("ref")),
      landingPageId: page.id,
      source: "LANDING_PAGE",
    });
    orderNo = order?.orderNo ?? null;
  } catch (e) {
    return fail(e);
  }
  if (orderNo) redirect(`/bayar/${orderNo}`);
  return { ok: true, message: "Pendaftaran berhasil. Tim kami akan menghubungi Anda melalui WhatsApp." };
}
