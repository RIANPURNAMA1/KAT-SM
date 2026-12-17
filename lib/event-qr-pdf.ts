import QRCode from "qrcode";
import { jsPDF } from "jspdf";

/**
 * PDF poster QR absensi event (A4 portrait). Desainnya mengikuti poster cetak HTML
 * (/admin/events/[id]/absensi): halaman putih, semua rata tengah, eyebrow biru, judul tebal,
 * QR di kotak berbingkai, "Scan untuk absen", 3 langkah, lalu URL.
 * QR digambar sebagai vektor (tajam di ukuran cetak berapa pun); teks memakai font standar PDF.
 */

export type EventQrPdfInput = {
  name: string;
  startAt: Date;
  endAt: Date | null;
  location: string | null;
  url: string;
};

type RGB = [number, number, number];
// Palet sama dengan poster HTML (Tailwind slate + biru).
const BLUE: RGB = [37, 99, 235]; // #2563eb
const INK: RGB = [15, 23, 42]; // #0f172a
const SLATE6: RGB = [71, 85, 105]; // #475569
const SLATE7: RGB = [51, 65, 85]; // #334155
const SLATE4: RGB = [148, 163, 184]; // #94a3b8
const BORDER: RGB = [226, 232, 240]; // #e2e8f0

const W = 210;
const H = 297;
const M = 22;
const PT = 0.3528; // 1 pt dalam mm

/** Font standar PDF hanya mengenal Latin-1: buang emoji & huruf di luar itu agar tidak jadi karakter rusak. */
const bersih = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[^ -~ -ÿ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const tanggal = (d: Date) =>
  d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).replace(/\./g, ":").replace(" pukul", ",");

export async function buatPdfQrAbsensi(ev: EventQrPdfInput): Promise<Buffer> {
  // Dua tahap: ukur tinggi isi, lalu gambar ulang dengan sedikit offset agar isi seimbang secara vertikal.
  const ukur = gambar(ev, 0);
  const sisa = Math.max(0, H - 18 - ukur.akhir);
  return Buffer.from(gambar(ev, sisa * 0.45).doc.output("arraybuffer"));
}

function gambar(ev: EventQrPdfInput, offset: number): { doc: jsPDF; akhir: number } {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const color = (c: RGB) => doc.setTextColor(...c);
  const center = (t: string, y: number, o?: { charSpace?: number }) => doc.text(t, W / 2, y, { align: "center", ...o });
  const maxW = W - M * 2;

  doc.setProperties({ title: `QR Absensi - ${bersih(ev.name)}`, author: "KAT SM", creator: "KAT SM" });

  // ── Eyebrow ───────────────────────────────────────────────────
  let y = 30 + offset;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  color(BLUE);
  // Jarak antarhuruf digambar manual agar benar-benar rata tengah.
  const eb = "ABSENSI PESERTA";
  const sp = 1.2;
  const ebW = [...eb].reduce((a, ch) => a + doc.getTextWidth(ch), 0) + sp * (eb.length - 1);
  let ex = (W - ebW) / 2;
  for (const ch of eb) {
    doc.text(ch, ex, y);
    ex += doc.getTextWidth(ch) + sp;
  }

  // ── Judul (kecilkan huruf bila panjang, maksimal 3 baris) ─────
  const nama = bersih(ev.name) || "Event";
  let ukuran = 26;
  let baris: string[] = doc.setFontSize(ukuran).splitTextToSize(nama, maxW);
  while (baris.length > 2 && ukuran > 15) {
    ukuran -= 1;
    baris = doc.setFontSize(ukuran).splitTextToSize(nama, maxW);
  }
  baris = baris.slice(0, 3);
  const lh = ukuran * PT * 1.2;
  color(INK);
  y += 6 + ukuran * PT * 0.75;
  baris.forEach((t, i) => center(t, y + i * lh));
  y += (baris.length - 1) * lh;

  // ── Tanggal & lokasi ──────────────────────────────────────────
  const lokasi = bersih(ev.location ?? "");
  const tgl = `${tanggal(ev.startAt)} WIB`;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  color(SLATE6);
  const tglBaris: string[] = [tgl, ...(lokasi ? (doc.splitTextToSize(lokasi, maxW) as string[]).slice(0, 2) : [])];
  y += 9;
  tglBaris.forEach((t, i) => center(t, y + i * 5.6));
  y += (tglBaris.length - 1) * 5.6;

  // ── Bagian bawah: ukur dulu agar QR menyesuaikan sisa ruang ────
  const langkah = [
    "Buka kamera HP, arahkan ke QR di atas.",
    "Ketik email yang dipakai saat mendaftar.",
  ];
  const bawahTinggi = 8 + 10 + 5 + 3 * 8.2 + 12; // "Scan" + daftar + url (perkiraan)
  const qrTop = y + 13;
  const kotak = Math.max(80, Math.min(118, H - 16 - bawahTinggi - qrTop + offset));
  const bx = (W - kotak) / 2;

  // ── QR dalam kotak berbingkai ─────────────────────────────────
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.7);
  doc.roundedRect(bx, qrTop, kotak, kotak, 4, 4, "FD");

  const qr = QRCode.create(ev.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const pad = kotak * 0.052;
  const sel = (kotak - pad * 2) / n;
  doc.setFillColor(...INK);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) doc.rect(bx + pad + c * sel, qrTop + pad + r * sel, sel + 0.03, sel + 0.03, "F");
    }
  }

  // ── "Scan untuk absen" ────────────────────────────────────────
  y = qrTop + kotak + 15;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(23);
  color(INK);
  center("Scan untuk absen", y);

  // ── Langkah (blok rata kiri, dipusatkan seperti poster HTML) ──
  doc.setFontSize(11.5);
  const isi: { teks: string; tebal?: string; akhir?: string }[] = [
    { teks: langkah[0] },
    { teks: langkah[1] },
    { teks: "Cek data Anda, lalu tekan ", tebal: "Konfirmasi Kehadiran", akhir: "." },
  ];
  const lebarBaris = (it: (typeof isi)[number]) => {
    doc.setFont("helvetica", "normal");
    let w = doc.getTextWidth(it.teks);
    if (it.tebal) {
      doc.setFont("helvetica", "bold");
      w += doc.getTextWidth(it.tebal);
      doc.setFont("helvetica", "normal");
      w += doc.getTextWidth(it.akhir ?? "");
    }
    return w;
  };
  const blokW = Math.max(...isi.map(lebarBaris)) + 7;
  const lx = (W - blokW) / 2;
  y += 11;
  isi.forEach((it, i) => {
    const by = y + i * 8.2;
    doc.setFont("helvetica", "normal");
    color(SLATE4);
    doc.text(`${i + 1}.`, lx, by);
    color(SLATE7);
    let x = lx + 7;
    doc.text(it.teks, x, by);
    if (it.tebal) {
      x += doc.getTextWidth(it.teks);
      doc.setFont("helvetica", "bold");
      color(INK);
      doc.text(it.tebal, x, by);
      x += doc.getTextWidth(it.tebal);
      doc.setFont("helvetica", "normal");
      color(SLATE7);
      doc.text(it.akhir ?? "", x, by);
    }
  });

  // ── URL ───────────────────────────────────────────────────────
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  color(SLATE4);
  const urlBaris: string[] = doc.splitTextToSize(ev.url, maxW);
  const urlTampil = urlBaris.slice(0, 2);
  urlTampil.forEach((t, i) => center(t, y + 3 * 8.2 + 5 + i * 4));

  return { doc, akhir: y + 3 * 8.2 + 5 + (urlTampil.length - 1) * 4 };
}
