import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { daftarkanFont, gambarKop } from "./event-qr-pdf";

/**
 * PDF daftar hadir manual (lembar paraf) untuk cadangan bila absensi QR bermasalah.
 * A4 portrait, kop event di tiap halaman, kolom paraf zig-zag (ganjil kiri, genap kanan)
 * seperti daftar hadir pada umumnya, baris kosong untuk peserta yang belum terdaftar,
 * dan kolom tanda tangan panitia di akhir dokumen.
 */

export type AbsensiManualPeserta = {
  name: string;
  whatsapp: string;
  ticketCode: string | null;
  kota: string | null;
  /** Jam hadir bila sudah absen (QR / manual) — dicetak sebagai keterangan. */
  hadirPukul: Date | null;
};

export type AbsensiManualInput = {
  name: string;
  startAt: Date;
  endAt: Date | null;
  location: string | null;
  peserta: AbsensiManualPeserta[];
  barisKosong: number;
  dicetakOleh: string;
};

type RGB = [number, number, number];
const INK: RGB = [15, 23, 42];
const SLATE5: RGB = [100, 116, 139];
const SLATE7: RGB = [51, 65, 85];
const NAVY: RGB = [8, 30, 80];
const GREY: RGB = [80, 99, 123];
const GREEN: RGB = [21, 128, 61];
const GRID: RGB = [148, 163, 184];

const W = 210;
const H = 297;
const M = 12;

/** Font standar PDF hanya mengenal Latin-1. */
const bersih = (s: string) => s.normalize("NFKC").replace(/[^ -~\u00a0-\u00ff\u2013\u2014\u2022]/g, "").replace(/\s+/g, " ").trim();

const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", ...o });
const tanggal = (d: Date) => fmt(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const jam = (d: Date) => fmt(d, { hour: "2-digit", minute: "2-digit", hour12: false }).replace(/\./g, ":");

const samarkanWa = (wa: string) => {
  const d = wa.replace(/\D/g, "");
  return d.length > 7 ? `${d.slice(0, 4)}****${d.slice(-3)}` : d ? "****" : "-";
};

export function buatPdfAbsensiManual(ev: AbsensiManualInput): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const nama = bersih(ev.name) || "Event";
  doc.setProperties({ title: `Daftar Hadir - ${nama}`, author: "KAT SM", creator: "KAT SM" });

  const waktu = `${tanggal(ev.startAt)}, ${jam(ev.startAt)}${ev.endAt ? ` - ${jam(ev.endAt)}` : ""} WIB`;
  const lokasi = bersih(ev.location ?? "");

  daftarkanFont(doc);

  // ── Kop (digambar ulang di setiap halaman), senada dengan poster QR absensi ──
  const PT = 25.4 / 72; // mm per point
  const kop = (): number => {
    gambarKop(doc, PT);
    const tengah = (t: string, y: number) => doc.text(t, W / 2, y, { align: "center" });

    doc.setFont("ExtraBold", "normal");
    doc.setFontSize(28);
    doc.setTextColor(...NAVY);
    tengah("DAFTAR HADIR", 44);

    doc.setFont("SemiBold", "normal");
    doc.setFontSize(12.5);
    doc.setTextColor(...GREY);
    const sub = nama.split(/\s*[—–|•·]\s*|\s+-\s+/).filter(Boolean).join("  •  ");
    const judul = (doc.splitTextToSize(sub, W - M * 2) as string[]).slice(0, 2);
    let y = 51.5;
    judul.forEach((t, i) => tengah(t, y + i * 5.4));
    y += (judul.length - 1) * 5.4;

    doc.setFont("Medium", "normal");
    doc.setFontSize(9);
    y += 5.5;
    tengah(waktu, y);
    if (lokasi) {
      y += 4.5;
      tengah((doc.splitTextToSize(lokasi, W - M * 2) as string[])[0], y);
    }
    return y + 4.5;
  };

  const awalTabel = kop();

  const body = [
    ...ev.peserta.map((p, i) => [
      String(i + 1),
      bersih(p.name) || "-",
      samarkanWa(p.whatsapp),
      bersih(p.kota ?? "") || "-",
      p.ticketCode ?? "",
      "",
      p.hadirPukul ? `Sudah hadir ${jam(p.hadirPukul)}` : "",
    ]),
    ...Array.from({ length: ev.barisKosong }, (_, k) => [String(ev.peserta.length + k + 1), "", "", "", "", "", ""]),
  ];
  const jumlah = body.length;
  const hadirSet = new Set(ev.peserta.flatMap((p, i) => (p.hadirPukul ? [i] : [])));

  autoTable(doc, {
    startY: awalTabel,
    margin: { left: M, right: M, top: awalTabel, bottom: 16 },
    head: [["No", "Nama Peserta", "WhatsApp", "Kota / Kab.", "Kode Tiket", "Paraf", "Ket."]],
    body,
    theme: "grid",
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      textColor: INK,
      lineColor: GRID,
      lineWidth: 0.2,
      cellPadding: { top: 1.5, bottom: 1.5, left: 1.8, right: 1.8 },
      minCellHeight: 10,
      valign: "middle",
      overflow: "linebreak",
    },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold", halign: "center", minCellHeight: 8, lineColor: GRID, lineWidth: 0.2 },
    columnStyles: {
      0: { cellWidth: 9, halign: "center", textColor: SLATE5 },
      1: { cellWidth: 50 },
      2: { cellWidth: 25, halign: "center", fontSize: 8 },
      3: { cellWidth: 28, fontSize: 8 },
      4: { cellWidth: 20, halign: "center", fontSize: 7.5, font: "courier" },
      5: { cellWidth: 38 },
      6: { cellWidth: 16, halign: "center", fontSize: 6.5, textColor: GREEN },
    },
    didDrawCell: (d) => {
      if (d.section !== "body" || d.column.index !== 5) return;
      // Paraf zig-zag: nomor ganjil di kiri, genap di kanan.
      const genap = d.row.index % 2 === 1;
      const setengah = d.cell.width / 2;
      const x = d.cell.x + (genap ? setengah : 0) + 1.8;
      const yb = d.cell.y + d.cell.height - 2.2;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(...SLATE5);
      doc.text(`${d.row.index + 1}.`, x, d.cell.y + 3.6);
      doc.setDrawColor(...GRID);
      doc.setLineDashPattern([0.6, 0.6], 0);
      doc.line(x + 1, yb, x + setengah - 4, yb);
      doc.setLineDashPattern([], 0);
      if (hadirSet.has(d.row.index)) {
        // Sudah absen sebelumnya: beri tanda centang kecil.
        doc.setDrawColor(...GREEN);
        doc.setLineWidth(0.5);
        const cx = d.cell.x + d.cell.width - 5.5;
        const cy = d.cell.y + d.cell.height / 2;
        doc.line(cx - 1.6, cy, cx - 0.4, cy + 1.3);
        doc.line(cx - 0.4, cy + 1.3, cx + 1.8, cy - 1.4);
        doc.setLineWidth(0.2);
      }
    },
    willDrawPage: (d) => {
      if (d.pageNumber > 1) kop();
    },
  });

  // ── Ringkasan & tanda tangan panitia ──────────────────────────
  let y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  const tinggiBlok = 42;
  if (y + tinggiBlok > H - 16) {
    doc.addPage();
    y = kop() + 4;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...SLATE7);
  doc.text(`Terdaftar: ${ev.peserta.length} peserta`, M, y);
  doc.text("Jumlah hadir: ............ orang", M, y + 6);
  doc.text("Peserta tambahan (tidak terdaftar): ............ orang", M, y + 12);

  const tx = W - M - 62;
  doc.text(`............................., ${fmt(ev.startAt, { day: "numeric", month: "long", year: "numeric" })}`, tx + 31, y, { align: "center" });
  doc.text("Panitia / Penanggung Jawab", tx + 31, y + 6, { align: "center" });
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.3);
  doc.line(tx, y + 30, tx + 62, y + 30);
  doc.setFontSize(8);
  doc.setTextColor(...SLATE5);
  doc.text("Nama & tanda tangan", tx + 31, y + 34, { align: "center" });

  // ── Footer tiap halaman ───────────────────────────────────────
  const total = doc.getNumberOfPages();
  const dicetak = `Dicetak ${fmt(new Date(), { day: "numeric", month: "short", year: "numeric" })} ${jam(new Date())} WIB oleh ${bersih(ev.dicetakOleh)}`;
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE5);
    doc.text(`${dicetak}  -  Daftar hadir manual (cadangan absensi QR)  -  ${jumlah} baris`, M, H - 8);
    doc.text(`Halaman ${i} dari ${total}`, W - M, H - 8, { align: "right" });
  }

  return Buffer.from(doc.output("arraybuffer"));
}
