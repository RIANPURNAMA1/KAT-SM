"use server";

import { AdPlatform, CampaignStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { optStr, str, toInt } from "@/lib/utils";
import { fromLocalInput } from "@/lib/format";
import { campaignAllocation, postLedger } from "@/lib/services/wallet";

const PLATFORMS = Object.values(AdPlatform);
const STATUSES = Object.values(CampaignStatus);

/** ADS-001..004: buat / ubah campaign. */
export async function saveCampaign(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const id = toInt(fd.get("id"));
    const actor = await requireAction("ads", id ? "update" : "create");
    const name = str(fd.get("name"));
    const affiliateId = toInt(fd.get("affiliateId"));
    const productId = toInt(fd.get("productId"));
    const platform = str(fd.get("platform")) as AdPlatform;
    const status = (str(fd.get("status")) || "DRAFT") as CampaignStatus;
    const startDate = fromLocalInput(str(fd.get("startDate")));
    const endDate = fromLocalInput(str(fd.get("endDate")));
    const budget = toInt(fd.get("budget"));
    if (!name) throw new Error("Nama campaign wajib diisi.");
    if (!PLATFORMS.includes(platform)) throw new Error("Platform tidak valid.");
    if (!STATUSES.includes(status)) throw new Error("Status tidak valid.");
    if (!startDate) throw new Error("Tanggal mulai wajib diisi.");
    if (endDate && endDate < startDate) throw new Error("Tanggal selesai harus setelah tanggal mulai.");
    if (budget < 0) throw new Error("Anggaran tidak valid.");
    const aff = await prisma.affiliate.findUnique({ where: { id: affiliateId } });
    if (!aff || aff.status !== "APPROVED") throw new Error("Affiliate harus berstatus APPROVED.");
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new Error("Produk tidak ditemukan.");

    const data = { name, affiliateId, productId, platform, status, startDate, endDate, budget };
    if (id) {
      const before = await prisma.adCampaign.findUniqueOrThrow({ where: { id } });
      const after = await prisma.adCampaign.update({ where: { id }, data });
      await audit(actor, "CAMPAIGN_UPDATED", "ads", id, before, after);
    } else {
      const c = await prisma.adCampaign.create({ data });
      await audit(actor, "CAMPAIGN_CREATED", "ads", c.id, null, c);
    }
    return { ok: true, message: "Campaign disimpan." };
  } catch (e) {
    return fail(e);
  }
}

/** WAL-004 / ADS-005: alokasikan saldo tersedia affiliate ke campaign. */
export async function allocateFunds(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("ads", "update");
    const campaignId = toInt(fd.get("campaignId"));
    const amount = toInt(fd.get("amount"));
    if (amount <= 0) throw new Error("Nominal alokasi harus lebih dari 0.");
    const camp = await prisma.adCampaign.findUniqueOrThrow({ where: { id: campaignId } });
    await prisma.$transaction(async (tx) => {
      const entry = await postLedger(tx, {
        affiliateId: camp.affiliateId, productId: camp.productId, type: "AD_BUDGET_ALLOCATION", amount, campaignId,
        note: optStr(fd.get("note")) ?? `Alokasi anggaran ke campaign ${camp.name}`, actor,
      });
      await audit(actor, "AD_BUDGET_ALLOCATED", "ads", campaignId, null, entry, tx);
    });
    return { ok: true, message: "Dana berhasil dialokasikan." };
  } catch (e) {
    return fail(e);
  }
}

/** WAL-006: kembalikan sisa dana teralokasi ke saldo tersedia. */
export async function returnFunds(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("ads", "update");
    const campaignId = toInt(fd.get("campaignId"));
    const camp = await prisma.adCampaign.findUniqueOrThrow({ where: { id: campaignId } });
    await prisma.$transaction(async (tx) => {
      const alloc = await campaignAllocation(tx, campaignId);
      const amount = toInt(fd.get("amount")) || alloc.outstanding;
      if (amount <= 0) throw new Error("Tidak ada sisa dana untuk dikembalikan.");
      const entry = await postLedger(tx, {
        affiliateId: camp.affiliateId, productId: camp.productId, type: "AD_BUDGET_RETURN", amount, campaignId,
        note: optStr(fd.get("note")) ?? `Pengembalian sisa anggaran campaign ${camp.name}`, actor,
      });
      await audit(actor, "AD_BUDGET_RETURNED", "ads", campaignId, null, entry, tx);
    });
    return { ok: true, message: "Sisa dana dikembalikan ke saldo tersedia." };
  } catch (e) {
    return fail(e);
  }
}

/** ADS-006 + WAL-005: input laporan iklan; spend dicatat sebagai AD_SPEND pada ledger. */
export async function saveReport(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("ads", "update");
    const campaignId = toInt(fd.get("campaignId"));
    const reportDate = fromLocalInput(str(fd.get("reportDate")));
    if (!reportDate) throw new Error("Tanggal laporan wajib diisi.");
    const nums = ["impressions", "reach", "clicks", "spend", "leads", "conversions", "revenue"] as const;
    const v = Object.fromEntries(nums.map((k) => [k, Math.max(0, toInt(fd.get(k)))])) as Record<(typeof nums)[number], number>;
    if (v.reach > v.impressions && v.impressions > 0) throw new Error("Reach tidak boleh melebihi impression.");
    const camp = await prisma.adCampaign.findUniqueOrThrow({ where: { id: campaignId } });
    await prisma.$transaction(async (tx) => {
      const report = await tx.adReport.create({ data: { campaignId, reportDate, ...v, note: optStr(fd.get("note")) } });
      if (v.spend > 0) {
        await postLedger(tx, {
          affiliateId: camp.affiliateId, productId: camp.productId, type: "AD_SPEND", amount: v.spend, campaignId,
          note: `Spend ${camp.platform} ${reportDate.toISOString().slice(0, 10)} (laporan #${report.id})`, actor,
        });
      }
      await audit(actor, "AD_REPORT_CREATED", "ads", campaignId, null, report, tx);
    });
    return { ok: true, message: "Laporan iklan disimpan." };
  } catch (e) {
    return fail(e);
  }
}

/** Hapus laporan — hanya laporan tanpa spend (spend sudah tercatat permanen di ledger). */
export async function deleteReport(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const actor = await requireAction("ads", "delete");
    const id = toInt(fd.get("id"));
    const r = await prisma.adReport.findUniqueOrThrow({ where: { id } });
    if (r.spend > 0) throw new Error("Laporan dengan spend tidak dapat dihapus karena sudah tercatat di ledger saldo. Gunakan penyesuaian saldo bila perlu koreksi.");
    await prisma.adReport.delete({ where: { id } });
    await audit(actor, "AD_REPORT_DELETED", "ads", r.campaignId, r, null);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
