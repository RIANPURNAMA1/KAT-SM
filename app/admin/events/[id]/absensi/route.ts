import QRCode from "qrcode";
import { getCurrentAdmin, can } from "@/lib/auth";
import { requestBaseUrl } from "@/lib/app-url";
import { checkinAdmin } from "@/lib/services/checkin";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Poster QR absensi siap cetak (A4), tanpa tampilan admin. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin, "event", "view")) return new Response("Tidak diizinkan.", { status: 403 });
  const ev = await checkinAdmin(Number((await params).id) || 0);
  if (!ev?.token) return new Response("Event tidak ditemukan.", { status: 404 });
  const url = `${await requestBaseUrl()}/absen/${ev.token}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
  const tgl = ev.startAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>QR Absensi — ${esc(ev.name)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #f1f5f9; }
  .page { max-width: 180mm; margin: 24px auto; background: #fff; border-radius: 16px; padding: 18mm 16mm; text-align: center; }
  .eyebrow { font-size: 13px; letter-spacing: .14em; text-transform: uppercase; color: #2563eb; font-weight: 700; margin: 0; }
  h1 { font-size: 30px; line-height: 1.2; margin: 10px 0 6px; }
  .date { color: #475569; font-size: 15px; margin: 0; }
  .qr { width: 118mm; height: 118mm; margin: 12mm auto 8mm; padding: 6mm; border: 2px solid #e2e8f0; border-radius: 14px; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .big { font-size: 26px; font-weight: 800; margin: 0; }
  ol { text-align: left; display: inline-block; margin: 14px 0 0; padding-left: 22px; font-size: 15px; color: #334155; line-height: 1.8; }
  .url { margin-top: 12mm; font-size: 11px; color: #94a3b8; word-break: break-all; }
  .bar { display: flex; gap: 8px; justify-content: center; margin: 16px; }
  .bar button { font: inherit; font-weight: 600; padding: 10px 18px; border-radius: 10px; border: 0; background: #0f172a; color: #fff; cursor: pointer; }
  @media print { body { background: #fff; } .page { margin: 0; border-radius: 0; padding: 0; max-width: none; } .bar { display: none; } }
</style></head><body>
<div class="bar"><button onclick="window.print()">Cetak / Simpan PDF</button></div>
<div class="page">
  <p class="eyebrow">Absensi Peserta</p>
  <h1>${esc(ev.name)}</h1>
  <p class="date">${esc(tgl)} WIB${ev.location ? ` · ${esc(ev.location)}` : ""}</p>
  <div class="qr">${svg}</div>
  <p class="big">Scan untuk absen</p>
  <ol>
    <li>Buka kamera HP, arahkan ke QR di atas.</li>
    <li>Ketik email yang dipakai saat mendaftar.</li>
    <li>Cek data Anda, lalu tekan <b>Konfirmasi Kehadiran</b>.</li>
  </ol>
  <p class="url">${esc(url)}</p>
</div>
</body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
