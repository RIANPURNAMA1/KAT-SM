"use server";

import { redirect } from "next/navigation";
import { LandingStatus, LandingTemplate } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { saveUpload } from "@/lib/upload";
import { str, toInt } from "@/lib/utils";
import { uniqueSlug } from "@/lib/services/event";
import { isEventTemplate, parseContent, type LandingContent } from "@/lib/services/landing";

/** LP: buat / ubah halaman berbasis template. */
export async function saveLandingPage(_: ActionState, fd: FormData): Promise<ActionState> {
  let newId: number | null = null;
  try {
    const id = toInt(fd.get("id"));
    const admin = await requireAction("landing", id ? "update" : "create");
    const template = str(fd.get("template"));
    if (!(Object.values(LandingTemplate) as string[]).includes(template)) throw new Error("Template tidak valid.");
    const title = str(fd.get("title"));
    if (title.length < 3) throw new Error("Judul minimal 3 karakter.");
    const productId = toInt(fd.get("productId")) || null;
    const eventId = toInt(fd.get("eventId")) || null;
    if (isEventTemplate(template) && !eventId) throw new Error("Template seminar/webinar harus dihubungkan dengan event.");
    if (!isEventTemplate(template) && !productId) throw new Error("Template BDK/AJS harus dihubungkan dengan produk.");
    const slug = await uniqueSlug("landing", str(fd.get("slug")) || title, id || undefined);

    const before = id ? await prisma.landingPage.findUniqueOrThrow({ where: { id } }) : null;
    const prev = parseContent(before?.content);
    const banner = await saveUpload(fd.get("banner"), "pages");
    const remove = new Set(fd.getAll("removeImage").map(String));
    const images = prev.images.filter((u) => !remove.has(u));
    for (const f of fd.getAll("images")) {
      const url = await saveUpload(f, "pages");
      if (url) images.push(url);
    }
    const content: LandingContent = {
      headline: str(fd.get("headline")) || title,
      subheadline: str(fd.get("subheadline")),
      description: str(fd.get("description")),
      bannerUrl: banner ?? (fd.get("removeBanner") ? null : prev.bannerUrl),
      images: images.slice(0, 12),
      benefits: str(fd.get("benefits")).split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 20),
      priceText: str(fd.get("priceText")),
      schedule: str(fd.get("schedule")),
      ctaText: str(fd.get("ctaText")) || "Daftar Sekarang",
      showEmail: fd.get("showEmail") === "on",
      showCity: fd.get("showCity") === "on",
    };
    const data = {
      template: template as LandingTemplate,
      title,
      slug,
      productId: isEventTemplate(template) ? null : productId,
      eventId: isEventTemplate(template) ? eventId : null,
      content: content as object,
    };
    if (id) {
      const after = await prisma.landingPage.update({ where: { id }, data });
      await audit(admin, "LANDING_UPDATED", "landing", id, before, after);
    } else {
      const lp = await prisma.landingPage.create({ data });
      await audit(admin, "LANDING_CREATED", "landing", lp.id, null, lp);
      newId = lp.id;
    }
  } catch (e) {
    return fail(e);
  }
  if (newId) redirect(`/admin/landing-pages/${newId}`);
  return { ok: true, message: "Landing page tersimpan." };
}

export async function setLandingStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("landing", "update");
    const id = toInt(fd.get("id"));
    const status = str(fd.get("status")) as LandingStatus;
    if (!Object.values(LandingStatus).includes(status)) throw new Error("Status tidak valid.");
    const before = await prisma.landingPage.findUniqueOrThrow({ where: { id } });
    await prisma.landingPage.update({
      where: { id },
      data: { status, ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}) },
    });
    await audit(admin, status === "PUBLISHED" ? "LANDING_PUBLISHED" : `LANDING_${status}`, "landing", id, { status: before.status }, { status });
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteLandingPage(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("landing", "delete");
    const id = toInt(fd.get("id"));
    const before = await prisma.landingPage.findUniqueOrThrow({ where: { id } });
    if (before.status === "PUBLISHED") throw new Error("Nonaktifkan halaman sebelum menghapus.");
    await prisma.landingPage.delete({ where: { id } });
    await audit(admin, "LANDING_DELETED", "landing", id, before, null);
  } catch (e) {
    return fail(e);
  }
  redirect("/admin/landing-pages");
}
