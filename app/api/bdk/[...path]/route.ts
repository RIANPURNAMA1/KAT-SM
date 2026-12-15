import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin, can } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { bdkApiConfigured } from "@/lib/bdk-api";

/**
 * Proxy admin KAT SM → API BDK. Browser memanggil /api/bdk/<path>; server memeriksa login & hak akses
 * modul "lead", lalu meneruskan ke BDK dengan token server-ke-server (token tidak sampai ke browser).
 * Hanya path yang dipakai halaman Bisnis di Korea yang diteruskan.
 */
export const dynamic = "force-dynamic";

const ALLOW: RegExp[] = [
  /^pendaftaran(\/(\d+|export|stats))?$/,
  /^status-join$/,
  /^admin\/status-join(\/\d+)?$/,
  /^admin\/waitinglist$/,
  /^admin\/kupon(\/\d+)?$/,
  /^admin\/(pengaturan|whatsapp|email)$/,
  /^admin\/permintaan-fitur(\/(lampiran(\/[\w.-]+)?|\d+(\/(balasan|kirim))?))?$/,
  /^admin\/jadwal(\/(\d+|slot(\/\d+(\/peserta)?)?))?$/,
  /^admin\/pendaftaran\/(akses|generate-akun|\d+\/(password|katsm|status-peserta))$/,
  // Fitur admin BDK yang disamakan: status peserta manual, follow up, absensi BP, video tracking.
  /^admin\/status-peserta(\/\d+)?$/,
  /^admin\/follow-up(\/(\d+|count))?$/,
  /^admin\/absensi(\/(\d+|sesi\/\d+))?$/,
  /^admin\/video-tracking(\/export)?$/,
];

async function forward(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ success: false, error: "Tidak terautentikasi." }, { status: 401 });
  const { path } = await params;
  const sub = path.join("/");
  if (!ALLOW.some((r) => r.test(sub))) return NextResponse.json({ success: false, error: "Path tidak diizinkan." }, { status: 404 });

  const method = req.method;
  const need = method === "GET" ? "view" : method === "DELETE" ? "delete" : "update";
  if (!can(admin, "lead", need)) return NextResponse.json({ success: false, error: "Tidak punya hak akses." }, { status: 403 });
  if (!bdkApiConfigured()) return NextResponse.json({ success: false, error: "Koneksi API BDK belum dikonfigurasi." }, { status: 503 });

  const base = process.env.BDK_API_URL!.replace(/\/$/, "");
  const url = `${base}/api/${sub}${req.nextUrl.search}`;
  const hasBody = method !== "GET" && method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;
  try {
    const res = await fetch(url, {
      method,
      headers: { "x-katsm-token": process.env.BDK_API_TOKEN!, ...(body && body.byteLength ? { "content-type": req.headers.get("content-type") ?? "application/json" } : {}) },
      body: body && body.byteLength ? body : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
    if (method !== "GET") await audit(admin, `BDK_${method}`, "lead", sub, null, null).catch(() => {});
    const headers = new Headers();
    for (const h of ["content-type", "content-disposition"]) { const v = res.headers.get(h); if (v) headers.set(h, v); }
    return new NextResponse(res.body, { status: res.status, headers });
  } catch {
    return NextResponse.json({ success: false, error: "Tidak dapat menghubungi server BDK." }, { status: 502 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
