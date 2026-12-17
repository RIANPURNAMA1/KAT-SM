"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate, setLocaleCookie } from "@/lib/affiliate-auth";
import { isLocale } from "@/i18n/config";

/** Ganti bahasa portal: simpan di cookie (langsung berlaku) dan di akun member bila sedang login. */
export async function setLocaleAction(locale: string): Promise<{ ok: boolean }> {
  if (!isLocale(locale)) return { ok: false };
  setLocaleCookie(await cookies(), locale);
  const aff = await getCurrentAffiliate();
  if (aff) await prisma.affiliate.update({ where: { id: aff.id }, data: { locale } });
  revalidatePath("/", "layout");
  return { ok: true };
}
