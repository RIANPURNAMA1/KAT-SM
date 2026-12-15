"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { copyFile, mkdir } from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import { prisma } from "@/lib/db";
import { requireAction } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail, type ActionState } from "@/lib/action";
import { saveUpload } from "@/lib/upload";
import { optStr, str, toInt } from "@/lib/utils";
import { KUALITAS, POSTER_DIR, UKURAN, daftarDesain, hapusFile, jalankanPosterAi, posterAiTerkunci, posterAiEnabled, posterAiLimitHarian, posterAiModel } from "@/lib/services/poster-ai";
import { susunPrompt } from "@/lib/poster-template";

const MODULE = "affiliate"; // sama dengan Amunisi Promosi
const GAMBAR = ["image/png", "image/jpeg", "image/webp"];

/**
 * Kirim pesan di chat Poster AI (seperti chat GPT): satu kotak pesan + lampiran gambar.
 * Pesan pertama boleh memakai desain referensi; pesan berikutnya mengedit gambar hasil sebelumnya (basis).
 * Generate jalan di latar belakang; halaman memantau statusnya.
 */
export async function kirimPesanPoster(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction(MODULE, "create");
    if (posterAiTerkunci()) throw new Error("Fitur Poster AI belum dibuka (coming soon).");
    if (!posterAiEnabled()) throw new Error("Fitur Poster AI belum aktif: isi OPENAI_API_KEY di .env server.");
    const pesan = str(fd.get("pesan"));
    if (pesan.length < 3) throw new Error("Tulis pesan / instruksi poster dulu.");
    if (pesan.length > 4000) throw new Error("Pesan maksimal 4.000 karakter.");
    const size = str(fd.get("size"));
    const quality = str(fd.get("quality"));
    if (!(size in UKURAN)) throw new Error("Ukuran tidak valid.");
    if (!(quality in KUALITAS)) throw new Error("Kualitas tidak valid.");
    const jumlah = Math.min(4, Math.max(1, toInt(fd.get("jumlah")) || 1));

    // Kuota harian per admin (jumlah gambar), untuk mengendalikan biaya.
    const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }); // YYYY-MM-DD (WIB)
    const mulai = new Date(`${hariIni}T00:00:00+07:00`);
    const terpakai = await prisma.posterAi.aggregate({ where: { adminId: admin.id, createdAt: { gte: mulai }, status: { not: "GAGAL" } }, _sum: { jumlah: true } });
    const limit = posterAiLimitHarian();
    if ((terpakai._sum.jumlah ?? 0) + jumlah > limit) throw new Error(`Kuota harian ${limit} gambar sudah tercapai. Coba lagi besok.`);

    // Chat lama atau baru.
    let chatId = toInt(fd.get("chatId")) || null;
    const chat = chatId ? await prisma.posterAiChat.findUnique({ where: { id: chatId } }) : null;
    if (chatId && !chat) throw new Error("Percakapan tidak ditemukan.");

    // Lanjutkan dari gambar hasil sebelumnya di chat ini (bila dipilih).
    const basisReq = str(fd.get("basis"));
    let basis: string | null = null;
    if (basisReq && chat) {
      const milik = await prisma.posterAi.findMany({ where: { chatId: chat.id, status: "SELESAI" }, select: { hasil: true } });
      if (milik.some((m) => ((m.hasil as string[] | null) ?? []).includes(basisReq))) basis = basisReq;
    }
    // Desain referensi hanya untuk pesan pertama / saat tidak melanjutkan gambar.
    let desainUrl: string | null = null;
    const pilihDesain = str(fd.get("desain"));
    if (!basis && pilihDesain) {
      desainUrl = (await daftarDesain()).find((d) => d.file === pilihDesain)?.url ?? null;
      if (!desainUrl) throw new Error("Desain referensi tidak ditemukan.");
    }

    const files = fd.getAll("lampiran").filter((f): f is File => typeof f !== "string" && f.size > 0);
    if (files.length > 6) throw new Error("Maksimal 6 gambar per pesan.");
    for (const f of files) if (!GAMBAR.includes(f.type)) throw new Error(`File "${f.name}" harus PNG, JPG, atau WEBP.`);
    const lampiran: string[] = [];
    for (const f of files) {
      const url = await saveUpload(f, "poster-ai");
      if (url) lampiran.push(url);
    }
    const referensi = [...(basis ? [basis] : desainUrl ? [desainUrl] : []), ...lampiran];
    const prompt = susunPrompt({ pesan, basis: !!basis, desain: !!desainUrl, lampiran: lampiran.length });

    if (!chat) {
      const baru = await prisma.posterAiChat.create({
        data: { adminId: admin.id, adminName: admin.name, judul: pesan.replace(/\s+/g, " ").slice(0, 80), desain: desainUrl },
      });
      chatId = baru.id;
    } else {
      await prisma.posterAiChat.update({ where: { id: chat.id }, data: { updatedAt: new Date() } });
    }
    const job = await prisma.posterAi.create({
      data: {
        chatId, pesan, basis, adminId: admin.id, adminName: admin.name, prompt, size, quality, jumlah,
        referensi: referensi.length ? referensi : undefined, model: posterAiModel(quality),
      },
    });
    await audit(admin, "POSTER_AI_CREATED", MODULE, job.id, null, { chatId, pesan: pesan.slice(0, 300), size, quality, jumlah, lampiran: lampiran.length, desain: !!desainUrl, lanjutan: !!basis });
    after(() => jalankanPosterAi(job.id));
    revalidatePath("/admin/poster-ai");
    return { ok: true, redirectTo: `/admin/poster-ai?chat=${chatId}` };
  } catch (e) {
    return fail(e);
  }
}

/** Hapus satu percakapan beserta semua gambarnya. */
export async function hapusChatPoster(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction(MODULE, "delete");
    if (posterAiTerkunci()) throw new Error("Fitur Poster AI belum dibuka (coming soon).");
    const id = toInt(fd.get("id"));
    const chat = await prisma.posterAiChat.findUniqueOrThrow({ where: { id }, include: { posters: true } });
    const urls = chat.posters.flatMap((p) => [...((p.hasil as string[] | null) ?? []), ...((p.referensi as string[] | null) ?? [])]);
    await prisma.posterAiChat.delete({ where: { id } });
    const sisa = await prisma.posterAi.findMany({ select: { referensi: true, basis: true } });
    const dipakai = new Set(sisa.flatMap((s) => [...((s.referensi as string[] | null) ?? []), ...(s.basis ? [s.basis] : [])]));
    await hapusFile(urls.filter((u) => !dipakai.has(u)));
    await audit(admin, "POSTER_AI_CHAT_DELETED", MODULE, id, { judul: chat.judul, pesan: chat.posters.length }, null);
    revalidatePath("/admin/poster-ai");
    return { ok: true, redirectTo: "/admin/poster-ai" };
  } catch (e) {
    return fail(e);
  }
}

export async function hapusPosterAi(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction(MODULE, "delete");
    if (posterAiTerkunci()) throw new Error("Fitur Poster AI belum dibuka (coming soon).");
    const id = toInt(fd.get("id"));
    const row = await prisma.posterAi.findUniqueOrThrow({ where: { id } });
    await prisma.posterAi.delete({ where: { id } });
    const urls = [...((row.hasil as string[] | null) ?? []), ...((row.referensi as string[] | null) ?? [])];
    // File referensi bisa dipakai ulang oleh poster lain (fitur "pakai lagi" tidak menyalin file), jadi cek dulu.
    const sisa = await prisma.posterAi.findMany({ select: { referensi: true, basis: true } });
    const dipakai = new Set(sisa.flatMap((s) => [...((s.referensi as string[] | null) ?? []), ...(s.basis ? [s.basis] : [])]));
    await hapusFile(urls.filter((u) => !dipakai.has(u)));
    await audit(admin, "POSTER_AI_DELETED", MODULE, id, { prompt: row.prompt.slice(0, 300) }, null);
    revalidatePath("/admin/poster-ai");
    return { ok: true, message: "Poster dihapus." };
  } catch (e) {
    return fail(e);
  }
}

/** Gambar hasil yang valid milik poster tertentu. */
async function gambarHasil(fd: FormData) {
  const id = toInt(fd.get("id"));
  const url = str(fd.get("url"));
  const row = await prisma.posterAi.findUniqueOrThrow({ where: { id } });
  if (!((row.hasil as string[] | null) ?? []).includes(url) || !url.startsWith(POSTER_DIR)) throw new Error("Gambar tidak ditemukan.");
  return { row, url };
}

/** Salin file ke folder lain di uploads (file Amunisi/Event dikelola & dihapus oleh fiturnya sendiri). */
async function salinKe(url: string, folder: "promo" | "banners") {
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  await mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${path.extname(url)}`;
  await copyFile(path.join(process.cwd(), "public", url), path.join(dir, name));
  return `/uploads/${folder}/${name}`;
}

/** Simpan hasil ke Amunisi Promosi (poster) — umum, program, atau event. */
export async function simpanKeAmunisi(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction(MODULE, "create");
    if (posterAiTerkunci()) throw new Error("Fitur Poster AI belum dibuka (coming soon).");
    const { url } = await gambarHasil(fd);
    const title = str(fd.get("title"));
    if (title.length < 3 || title.length > 150) throw new Error("Judul 3–150 karakter.");
    const target = str(fd.get("target"));
    const tid = Number(target.slice(2));
    const productId = target.startsWith("P:") && Number.isInteger(tid) ? tid : null;
    const eventId = target.startsWith("E:") && Number.isInteger(tid) ? tid : null;
    const last = await prisma.promoMaterial.aggregate({ where: { kind: "POSTER" }, _max: { sortOrder: true } });
    const row = await prisma.promoMaterial.create({
      data: {
        kind: "POSTER", title, url: await salinKe(url, "promo"), productId, eventId,
        caption: optStr(fd.get("caption"))?.slice(0, 5000) ?? null,
        isActive: fd.get("isActive") === "on",
        sortOrder: (last._max.sortOrder ?? 0) + 1,
      },
    });
    await audit(admin, "PROMO_MATERIAL_CREATED", MODULE, row.id, null, { ...row, dari: "poster-ai" });
    revalidatePath("/admin/promo-materials");
    revalidatePath("/member/tools/amunisi");
    return { ok: true, message: "Tersimpan di Amunisi Promosi." };
  } catch (e) {
    return fail(e);
  }
}

/** Jadikan poster / banner event. */
export async function jadikanGambarEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const admin = await requireAction("event", "update");
    if (posterAiTerkunci()) throw new Error("Fitur Poster AI belum dibuka (coming soon).");
    const { url } = await gambarHasil(fd);
    const eventId = toInt(fd.get("eventId"));
    const field = str(fd.get("field")) === "bannerUrl" ? "bannerUrl" : "posterUrl";
    const before = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    const baru = await salinKe(url, "banners");
    await prisma.event.update({ where: { id: eventId }, data: { [field]: baru } });
    await audit(admin, "EVENT_UPDATED", "event", eventId, { [field]: before[field] }, { [field]: baru, dari: "poster-ai" });
    revalidatePath(`/admin/events/${eventId}`);
    return { ok: true, message: `${field === "posterUrl" ? "Poster" : "Banner"} event "${before.name}" diperbarui.` };
  } catch (e) {
    return fail(e);
  }
}
