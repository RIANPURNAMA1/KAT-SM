import { NextRequest, NextResponse } from "next/server";
import { can, getCurrentAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { disconnectWhatsApp, getWaSnapshot, hasSavedSession, sendWaText, startWhatsApp } from "@/lib/whatsapp";
import { rapikanJeda } from "@/lib/wa-antrean";
import { MAKS_PESAN_WA, TEST_MESSAGE, getWaSettings, parseNumbers, saveWaSettings } from "@/lib/wa-notif";
import { AFF_EVENT_INFO, MEMBER_EVENT_INFO } from "@/lib/notif-template";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

async function guard(write: boolean) {
  const admin = await getCurrentAdmin();
  if (!admin) return { err: fail("Tidak terautentikasi.", 401) };
  if (!can(admin, "setting", write ? "update" : "view")) return { err: fail("Anda tidak punya akses.", 403) };
  return { admin };
}

// Status koneksi + pengaturan (dipolling oleh halaman admin).
export async function GET() {
  try {
    const g = await guard(false);
    if (g.err) return g.err;
    let snap = getWaSnapshot();
    if (snap.status === "disconnected" && hasSavedSession()) { void startWhatsApp(); snap = getWaSnapshot(); }
    return NextResponse.json({ success: true, ...snap, hasSession: hasSavedSession(), settings: await getWaSettings() });
  } catch (e) {
    console.error("GET /api/admin/whatsapp:", e);
    return fail("Terjadi kesalahan server.", 500);
  }
}

// Aksi: connect | disconnect | test
export async function POST(req: NextRequest) {
  try {
    const g = await guard(true);
    if (g.err) return g.err;
    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === "connect") {
      void startWhatsApp();
      await new Promise((r) => setTimeout(r, 400));
      return NextResponse.json({ success: true, ...getWaSnapshot() });
    }
    if (action === "disconnect") {
      await disconnectWhatsApp();
      await saveWaSettings({ ...(await getWaSettings()), enabled: false });
      await audit(g.admin!, "SETTING_CHANGED", "setting", "wa_session", { connected: true }, { connected: false });
      return NextResponse.json({ success: true, ...getWaSnapshot() });
    }
    if (action === "test") {
      if (getWaSnapshot().status !== "connected") return fail("WhatsApp belum terhubung.");
      const numbers = parseNumbers(Array.isArray(body.numbers) ? body.numbers : []);
      if (numbers.length === 0) return fail("Isi minimal satu nomor tujuan yang valid.");
      const results = await sendWaText(numbers, TEST_MESSAGE, { langsung: true });
      if (results.every((r) => !r.ok)) return fail("Pesan tes gagal terkirim. Periksa nomor tujuan.", 502);
      return NextResponse.json({ success: true, results });
    }
    return fail("Aksi tidak dikenal.");
  } catch (e) {
    console.error("POST /api/admin/whatsapp:", e);
    return fail("Terjadi kesalahan server.", 500);
  }
}

// Simpan pengaturan notifikasi.
export async function PUT(req: NextRequest) {
  try {
    const g = await guard(true);
    if (g.err) return g.err;
    const body = await req.json();
    const numbers = parseNumbers(Array.isArray(body.numbers) ? body.numbers : []);
    const enabled = Boolean(body.enabled);
    const cur = await getWaSettings();
    const messages = { ...cur.messages };
    const memberNotif = body.memberNotif === undefined ? cur.memberNotif : Boolean(body.memberNotif);
    for (const k of [
      ...(Object.keys(AFF_EVENT_INFO) as (keyof typeof messages)[]),
      "adminNew" as const,
      ...(Object.keys(MEMBER_EVENT_INFO) as (keyof typeof messages)[]),
    ]) {
      if (typeof body.messages?.[k] === "string") messages[k] = body.messages[k].trim();
      if (messages[k].length > MAKS_PESAN_WA) return fail(`Setiap pesan maksimal ${MAKS_PESAN_WA} karakter.`);
    }
    if (numbers.length > 5) return fail("Maksimal 5 nomor admin.");
    if (enabled && getWaSnapshot().status !== "connected") return fail("Hubungkan WhatsApp terlebih dahulu sebelum mengaktifkan notifikasi.");
    const jeda = body.jeda ? rapikanJeda(body.jeda.min, body.jeda.max) : cur.jeda;
    await saveWaSettings({ enabled, numbers, memberNotif, messages, jeda });
    await audit(g.admin!, "SETTING_CHANGED", "setting", "wa_notif", { enabled: cur.enabled, numbers: cur.numbers, memberNotif: cur.memberNotif }, { enabled, numbers, memberNotif });
    return NextResponse.json({ success: true, settings: await getWaSettings() });
  } catch (e) {
    console.error("PUT /api/admin/whatsapp:", e);
    return fail("Terjadi kesalahan server.", 500);
  }
}
