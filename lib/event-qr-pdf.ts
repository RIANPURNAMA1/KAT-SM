import { readFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";

/**
 * PDF poster QR absensi event (A4 portrait) untuk dicetak dan dipajang di lokasi acara.
 * QR digambar sebagai vektor (tajam di ukuran cetak berapa pun), semua teks memakai font standar PDF.
 */

export type EventQrPdfInput = {
  name: string;
  startAt: Date;
  endAt: Date | null;
  location: string | null;
  url: string;
};

// Palet: biru brand KAT SM + netral. Satu warna aksen saja.
const BRAND: RGB = [2, 91, 149];
const BRAND_DARK: RGB = [1, 43, 69];
const INK: RGB = [17, 19, 24];
const MUTED: RGB = [91, 97, 112];
const LINE: RGB = [226, 232, 240];
const SOFT: RGB = [240, 246, 251];
type RGB = [number, number, number];

const W = 210;
const H = 297;
const M = 18; // margin kiri/kanan

/** Font standar PDF hanya mengenal Latin-1: buang emoji & huruf di luar itu agar tidak jadi karakter rusak. */
const bersih = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[^ -~ -ÿ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const tanggal = (d: Date) =>
  d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const jam = (d: Date) =>
  d.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).replace(".", ":");

async function gambar(file: string) {
  const buf = await readFile(path.join(process.cwd(), "public", file));
  return `data:image/png;base64,${buf.toString("base64")}`;
}

export async function buatPdfQrAbsensi(ev: EventQrPdfInput): Promise<Buffer> {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const fill = (c: RGB) => doc.setFillColor(...c);
  const draw = (c: RGB) => doc.setDrawColor(...c);
  const color = (c: RGB) => doc.setTextColor(...c);
  const center = (t: string, y: number, o?: { charSpace?: number }) => doc.text(t, W / 2, y, { align: "center", ...o });

  doc.setProperties({ title: `QR Absensi - ${bersih(ev.name)}`, author: "KAT SM", creator: "KAT SM" });

  // ── Header biru ───────────────────────────────────────────────
  const headerH = 64;
  fill(BRAND);
  doc.rect(0, 0, W, headerH, "F");
  fill(BRAND_DARK);
  doc.rect(0, headerH - 1.6, W, 1.6, "F");

  const logoH = 11;
  doc.addImage(await gambar("logo-katsm/5-login-white.png"), "PNG", M, 12, logoH * (959 / 274), logoH);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  color([186, 215, 237]);
  doc.text("ABSENSI KEHADIRAN PESERTA", M, 32, { charSpace: 0.9 });

  // Nama event: kecilkan huruf sampai muat maksimal 3 baris.
  const nama = bersih(ev.name) || "Event";
  let ukuran = 26;
  let baris: string[] = doc.setFontSize(ukuran).splitTextToSize(nama, W - M * 2);
  while (baris.length > 2 && ukuran > 15) {
    ukuran -= 1;
    baris = doc.setFontSize(ukuran).splitTextToSize(nama, W - M * 2);
  }
  baris = baris.slice(0, 3);
  color([255, 255, 255]);
  const lh = ukuran * 0.43;
  doc.text(baris, M, 42, { lineHeightFactor: 1.15 });
  void lh;

  // ── Info waktu & lokasi ───────────────────────────────────────
  let y = headerH + 13;
  const kolomW = (W - M * 2 - 8) / 2;
  const info: [string, string, string?][] = [
    [
      "TANGGAL & WAKTU",
      tanggal(ev.startAt),
      `${jam(ev.startAt)}${ev.endAt ? ` - ${jam(ev.endAt)}` : ""} WIB`,
    ],
    ["LOKASI", bersih(ev.location ?? "") || "Lihat informasi event"],
  ];
  info.forEach(([label, l1, l2], i) => {
    const x = M + i * (kolomW + 8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    color(MUTED);
    doc.text(label, x, y, { charSpace: 0.7 });
    doc.setFontSize(11.5);
    color(INK);
    const rows: string[] = doc.splitTextToSize(l1, kolomW).slice(0, 2);
    doc.text(rows, x, y + 6, { lineHeightFactor: 1.25 });
    if (l2) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      color(MUTED);
      doc.text(l2, x, y + 6 + rows.length * 5.2);
    }
  });
  draw(LINE);
  doc.setLineWidth(0.3);
  doc.line(M + kolomW + 4, y - 2, M + kolomW + 4, y + 17);

  // ── QR ────────────────────────────────────────────────────────
  const bingkai = 100;
  const bx = (W - bingkai) / 2;
  const by = y + 25;
  fill(SOFT);
  doc.roundedRect(bx - 5, by - 5, bingkai + 10, bingkai + 10, 6, 6, "F");
  fill([255, 255, 255]);
  draw(LINE);
  doc.setLineWidth(0.4);
  doc.roundedRect(bx, by, bingkai, bingkai, 4, 4, "FD");

  const qr = QRCode.create(ev.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const area = bingkai - 14; // ruang tenang (quiet zone) di dalam bingkai
  const sel = area / n;
  const qx = bx + 7;
  const qy = by + 7;
  fill(BRAND_DARK);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) doc.rect(qx + c * sel, qy + r * sel, sel + 0.03, sel + 0.03, "F");
    }
  }

  // Siku aksen di keempat sudut bingkai
  draw(BRAND);
  doc.setLineWidth(1.1);
  const s = 9;
  const o = 8; // jarak dari bingkai
  const corners: [number, number, number, number][] = [
    [bx - o, by - o, 1, 1],
    [bx + bingkai + o, by - o, -1, 1],
    [bx - o, by + bingkai + o, 1, -1],
    [bx + bingkai + o, by + bingkai + o, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    doc.line(cx, cy, cx + dx * s, cy);
    doc.line(cx, cy, cx, cy + dy * s);
  }

  // ── Ajakan ────────────────────────────────────────────────────
  const ay = by + bingkai + 22;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  color(INK);
  center("Scan untuk Absen", ay);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  color(MUTED);
  center("Arahkan kamera HP ke kode QR di atas", ay + 7.5);

  // ── 3 langkah ─────────────────────────────────────────────────
  const langkah: [string, string][] = [
    ["Scan QR", "Buka kamera HP lalu arahkan ke kode QR."],
    ["Isi email", "Ketik email yang dipakai saat mendaftar."],
    ["Konfirmasi", "Cek data Anda, lalu tekan Konfirmasi Kehadiran."],
  ];
  const sy = ay + 18;
  const lebar = (W - M * 2) / 3;
  langkah.forEach(([judul, isi], i) => {
    const x = M + i * lebar;
    fill(BRAND);
    doc.circle(x + 4.2, sy + 1.2, 4.2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    color([255, 255, 255]);
    doc.text(String(i + 1), x + 4.2, sy + 2.7, { align: "center" });
    doc.setFontSize(11);
    color(INK);
    doc.text(judul, x + 11.5, sy + 2.4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    color(MUTED);
    const rows: string[] = doc.splitTextToSize(isi, lebar - 14);
    doc.text(rows, x + 11.5, sy + 8, { lineHeightFactor: 1.3 });
  });

  // ── Footer ────────────────────────────────────────────────────
  draw(LINE);
  doc.setLineWidth(0.3);
  doc.line(M, H - 22, W - M, H - 22);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  color(MUTED);
  const url: string[] = doc.splitTextToSize(ev.url, W - M * 2);
  doc.text(url[0], M, H - 15.5);
  doc.setFont("helvetica", "bold");
  color(BRAND);
  doc.text("Digital Support System Sukses Mendunia", W - M, H - 15.5, { align: "right" });
  fill(BRAND);
  doc.rect(0, H - 4, W, 4, "F");

  return Buffer.from(doc.output("arraybuffer"));
}
