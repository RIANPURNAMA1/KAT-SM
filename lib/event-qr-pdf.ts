import { readFileSync } from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";

/**
 * PDF poster QR absensi event (A4 portrait), mengikuti desain cetak "Absensi Peserta":
 * kop dua logo, judul besar, nama event, QR dengan bingkai sudut, link absensi, 3 langkah, dan pita bawah.
 * Koordinat dalam point (A4 = 595,28 x 841,89). QR digambar vektor agar tajam saat dicetak.
 */

export type EventQrPdfInput = { name: string; url: string };

type RGB = [number, number, number];
const NAVY: RGB = [8, 30, 80]; // #081e50
const GREY: RGB = [80, 99, 123]; // #50637b
const LINE: RGB = [209, 217, 226];
const WHITE: RGB = [255, 255, 255];

const W = 595.28;
const H = 841.89;
const ASSETS = path.join(process.cwd(), "lib", "assets", "poster");
const asset = (file: string) => readFileSync(path.join(ASSETS, file)).toString("base64");

type Bobot = "Medium" | "SemiBold" | "Bold" | "ExtraBold";
const BOBOT: Bobot[] = ["Medium", "SemiBold", "Bold", "ExtraBold"];
const LANGKAH = [
  "Pindai kode QR dengan kamera ponsel.",
  "Buka tautan yang muncul di layar.",
  "Ikuti petunjuk untuk mencatat kehadiran Anda.",
];

/** Buang emoji (tidak ada di font) dan rapikan spasi. */
const bersih = (s: string) => s.normalize("NFKC").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();

/** Daftarkan Montserrat ke dokumen; dipakai juga oleh badge peserta. */
export function daftarkanFont(doc: jsPDF) {
  for (const b of BOBOT) {
    doc.addFileToVFS(`Montserrat-${b}.ttf`, asset(`Montserrat-${b}.ttf`));
    doc.addFont(`Montserrat-${b}.ttf`, b, "normal");
  }
}

/**
 * Kop dua logo + garis pemisah, dipakai poster QR dan daftar hadir manual. Font harus sudah didaftarkan.
 * `k` = satuan dokumen per point (1 untuk dokumen "pt", 25,4/72 untuk "mm").
 */
export function gambarKop(doc: jsPDF, k = 1) {
  const teks = (t: string, x: number, y: number, bobot: Bobot, ukuran: number, warna: RGB, align: "left" | "right" = "left") => {
    doc.setFont(bobot, "normal");
    doc.setFontSize(ukuran);
    doc.setTextColor(...warna);
    doc.text(t, x * k, y * k, { align });
  };
  const logo = (file: string, x: number, alias: string) => doc.addImage(`data:image/png;base64,${asset(file)}`, "PNG", x * k, 9.96 * k, 68.11 * k, 68.11 * k, alias, "FAST");

  logo("logo-sukses-mendunia.png", 19.86, "sm");
  teks("SUKSES", 86.7, 36.8, "ExtraBold", 16, NAVY);
  teks("MENDUNIA", 86.7, 53.6, "ExtraBold", 16, NAVY);
  teks("DIGITAL SUPPORT SYSTEM", 86.7, 67.3, "SemiBold", 7.44, GREY);
  teks("BISNIS DI", 508.6, 36.8, "ExtraBold", 16, NAVY, "right");
  teks("KOREA", 508.6, 53.6, "ExtraBold", 16, NAVY, "right");
  teks("BIZ INTRO & START-UP", 508.6, 67.3, "SemiBold", 7.44, GREY, "right");
  logo("logo-bisnis-di-korea.png", 505.75, "bdk");
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.744 * k);
  doc.line(31.3 * k, 89.7 * k, 564 * k, 89.7 * k);
}

export async function buatPdfQrAbsensi(ev: EventQrPdfInput): Promise<Buffer> {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  daftarkanFont(doc);
  const nama = bersih(ev.name) || "Event";
  doc.setProperties({ title: `Absensi Peserta | ${nama}`, author: "KAT SM", creator: "KAT SM" });

  const teks = (t: string, x: number, y: number, bobot: Bobot, ukuran: number, warna: RGB, align: "left" | "center" | "right" = "left") => {
    doc.setFont(bobot, "normal");
    doc.setFontSize(ukuran);
    doc.setTextColor(...warna);
    doc.text(t, x, y, { align });
  };

  gambarKop(doc);

  // ── Judul dan nama event (bagian nama dipisah dengan titik) ───
  teks("ABSENSI PESERTA", W / 2, 156.6, "ExtraBold", 46.88, NAVY, "center");
  const sub = nama.split(/\s*[—–|•·]\s*|\s+-\s+/).filter(Boolean).join("  •  ");
  const maxSub = 520;
  let ukuran = 17.49;
  doc.setFont("SemiBold", "normal");
  while (doc.setFontSize(ukuran).getTextWidth(sub) > maxSub && ukuran > 13) ukuran -= 0.5;
  const baris = (doc.splitTextToSize(sub, maxSub) as string[]).slice(0, 2);
  baris.forEach((t, i) => teks(t, W / 2, 192.7 + i * ukuran * 1.15, "SemiBold", ukuran, GREY, "center"));

  // ── Bingkai sudut ─────────────────────────────────────────────
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(4.46);
  doc.setLineCap("round");
  doc.setLineJoin("round");
  const sudut = (x: number, y: number, dx: 1 | -1, dy: 1 | -1) => {
    // Mulai dari ujung lengan mendatar, melengkung di sudut (x, y), lalu turun/naik.
    const L = 36.8, r = 8.56, k = r * 0.4353;
    doc.lines(
      [[-dx * (L - r), 0], [-dx * (r - k), 0, -dx * r, dy * k, -dx * r, dy * r], [0, dy * (L - r)]],
      x + dx * L, y, [1, 1], "S", false,
    );
  };
  sudut(97.1, 216.9, 1, 1);
  sudut(498.2, 216.9, -1, 1);
  sudut(97.1, 618, 1, -1);
  sudut(498.2, 618, -1, -1);

  // ── QR ────────────────────────────────────────────────────────
  const qr = QRCode.create(ev.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const kotak = 319.2;
  const sel = kotak / n;
  doc.setFillColor(0, 0, 0);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) doc.rect(138 + c * sel, 257.8 + r * sel, sel + 0.08, sel + 0.08, "F");
    }
  }

  // ── Link cadangan bila QR tidak bisa dipindai (bisa diketik, dan bisa diklik di PDF) ──
  teks("Kode QR tidak bisa dipindai? Buka link ini:", W / 2, 626, "Medium", 9, GREY, "center");
  let ukuranUrl = 11.5;
  doc.setFont("SemiBold", "normal");
  while (doc.setFontSize(ukuranUrl).getTextWidth(ev.url) > 520 && ukuranUrl > 8) ukuranUrl -= 0.5;
  (doc.splitTextToSize(ev.url, 520) as string[]).slice(0, 2).forEach((t, i) => {
    const y = 640 + i * ukuranUrl * 1.1;
    teks(t, W / 2, y, "SemiBold", ukuranUrl, NAVY, "center");
    const lebar = doc.getTextWidth(t);
    doc.link((W - lebar) / 2, y - ukuranUrl, lebar, ukuranUrl * 1.25, { url: ev.url });
  });

  // ── Langkah ───────────────────────────────────────────────────
  LANGKAH.forEach((t, i) => {
    const cy = 677 + i * 34;
    doc.setFillColor(...NAVY);
    doc.circle(85.15, cy, 12.65, "F");
    teks(String(i + 1), 85.15, cy + 5.2, "Bold", 14.51, WHITE, "center");
    teks(t, 110.1, cy + 5.95, "Medium", 17.11, NAVY);
  });

  // ── Pita bawah ────────────────────────────────────────────────
  doc.setFillColor(...NAVY);
  doc.rect(0, 779, W, H - 779, "F");
  doc.setDrawColor(...WHITE);
  doc.setLineWidth(1.12);
  doc.circle(39.85, 810.65, 8.55, "S");
  doc.ellipse(39.8, 810.65, 3.7, 8.55, "S");
  doc.setLineWidth(0.93);
  doc.line(31.3, 810.6, 48.4, 810.6);
  doc.line(32.4, 806.9, 47.2, 806.9);
  doc.line(32.4, 814.4, 47.2, 814.4);
  teks("bisnisdikorea.com", 56.2, 815.8, "SemiBold", 14.51, WHITE);
  teks("Indonesia – Korea Business Project", 564, 815.5, "Medium", 13.02, WHITE, "right");

  return Buffer.from(doc.output("arraybuffer"));
}
