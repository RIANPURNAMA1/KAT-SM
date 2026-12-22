import { jsPDF } from "jspdf";
import { daftarkanFont } from "./event-qr-pdf";

/**
 * Badge nama peserta, mengikuti desain cetak "Badge Peserta (polos)": A4 portrait, 8 badge per lembar
 * (2 x 4, tiap badge 4 x 2,5 inci), garis potong putus-putus. Cetak skala 100%. Koordinat dalam point.
 */

export type BadgePeserta = { name: string; kota: string | null; provinsi: string | null };

const W = 595.28;
const H = 841.89;
const BW = 288;
const BH = 180;
const X0 = (W - BW * 2) / 2;
const Y0 = 60.9;
const PER_LEMBAR = 8;
const MAKS = BW - 24;
const UKURAN_NAMA_MIN = 15;

const bersih = (s: string) => s.normalize("NFKC").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();

/** "KOTA BANDUNG" / "Kabupaten Bogor" -> "Bandung" / "Bogor"; huruf kapital semua dirapikan. */
function wilayah(s: string | null) {
  let t = bersih(s ?? "").replace(/^(kota adm(inistrasi)?\.?|kab(upaten)?\.? adm(inistrasi)?\.?|kota|kabupaten|kab\.)\s+/i, "");
  if (t && t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (m) => m.toUpperCase());
  return t.replace(/\b(dki|di)\b/gi, (m) => m.toUpperCase());
}

/** Bagian nama event untuk baris bawah; "Batch #n" dipisah dan ditebalkan. */
const bagianEvent = (nama: string) =>
  bersih(nama)
    .split(/\s*[—–|•·]\s*|\s+-\s+|\s*\b(batch\s*#?\s*\d+)\b\s*/i)
    .filter(Boolean)
    .map((t) => (/^batch\s*#?\s*\d+$/i.test(t) ? { teks: t.toUpperCase(), tebal: true } : { teks: t, tebal: false }));

/**
 * Singkat nama sampai `muat`, sesedikit mungkin, dengan satu nama panggilan tetap utuh. Berurutan:
 * gelar setelah koma dibuang, "Muhammad" di depan jadi "M.", nama tengah jadi inisial (dari belakang),
 * inisial tengah dibuang, lalu nama belakang jadi inisial. Nama yang sudah muat tidak diubah.
 */
export function singkatNama(nama: string, muat: (t: string) => boolean): string {
  if (muat(nama)) return nama;
  const kata = (nama.split(",")[0].trim() || nama).split(" ");
  const hasil = () => kata.join(" ");
  if (muat(hasil())) return hasil();
  if (kata.length > 1 && /^(muhammad|muhamad|mohammad|mohamad|muh\.?|moch\.?|mochammad|mochamad)$/i.test(kata[0])) kata[0] = "M.";
  // Nama panggilan: kata pertama, atau kata sesudahnya bila kata pertama sudah berupa inisial.
  let panggilan = 0;
  while (panggilan < kata.length - 1 && /^\p{L}{1,2}\.$/u.test(kata[panggilan])) panggilan++;
  const inisial = (i: number) => {
    if (kata[i].replace(/\./g, "").length > 1) kata[i] = `${[...kata[i]][0]}.`;
  };
  for (let i = kata.length - 2; i > panggilan && !muat(hasil()); i--) inisial(i);
  while (kata.length - 2 > panggilan && !muat(hasil())) kata.splice(kata.length - 2, 1);
  if (kata.length - 1 > panggilan && !muat(hasil())) inisial(kata.length - 1);
  return hasil();
}

export function buatPdfBadge(eventName: string, peserta: BadgePeserta[]): Buffer {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  daftarkanFont(doc);
  doc.setProperties({ title: `Badge Peserta - ${bersih(eventName)}`, author: "KAT SM", creator: "KAT SM" });

  const font = (bobot: string, ukuran: number) => {
    doc.setFont(bobot, "normal");
    doc.setFontSize(ukuran);
  };
  /** Kecilkan huruf sampai muat satu baris; bila masih kepanjangan, potong dengan elipsis. */
  const pas = (teks: string, bobot: string, ukuran: number, min: number) => {
    let u = ukuran;
    font(bobot, u);
    while (doc.getTextWidth(teks) > MAKS && u > min) font(bobot, (u -= 0.5));
    let t = teks;
    while (doc.getTextWidth(t) > MAKS && t.length > 1) t = t.replace(/.…?$/u, "…");
    return t;
  };

  const bagian = bagianEvent(eventName);
  const lembar = Math.max(1, Math.ceil(peserta.length / PER_LEMBAR));

  for (let l = 0; l < lembar; l++) {
    if (l) doc.addPage();

    // Garis potong dibentangkan sampai tepi kertas.
    doc.setDrawColor(140, 140, 140);
    doc.setLineWidth(0.5);
    doc.setLineDashPattern([4, 3], 0);
    for (let c = 0; c <= 2; c++) doc.line(X0 + c * BW, 0, X0 + c * BW, H);
    for (let r = 0; r <= 4; r++) doc.line(0, Y0 + r * BH, W, Y0 + r * BH);
    doc.setLineDashPattern([], 0);

    peserta.slice(l * PER_LEMBAR, (l + 1) * PER_LEMBAR).forEach((p, i) => {
      const left = X0 + (i % 2) * BW;
      const top = Y0 + Math.floor(i / 2) * BH;
      const cx = left + BW / 2;
      doc.setTextColor(0, 0, 0);

      // "PESERTA" berjarak antarhuruf, digambar per huruf agar tetap rata tengah.
      font("Bold", 6.66);
      const huruf = [..."PESERTA"];
      const jarak = 2.3;
      let x = cx - (huruf.reduce((a, h) => a + doc.getTextWidth(h), 0) + jarak * (huruf.length - 1)) / 2;
      for (const h of huruf) {
        doc.text(h, x, top + 54);
        x += doc.getTextWidth(h) + jarak;
      }

      // Nama panjang disingkat dulu; hurufnya baru dikecilkan lebih jauh bila singkatan pun tidak muat.
      const lengkap = bersih(p.name).toUpperCase() || "-";
      const muat = (t: string) => {
        font("ExtraBold", UKURAN_NAMA_MIN);
        return doc.getTextWidth(t) <= MAKS;
      };
      doc.text(pas(singkatNama(lengkap, muat), "ExtraBold", 19.44, 10), cx, top + 81.9, { align: "center" });

      const asal = [wilayah(p.kota), wilayah(p.provinsi)].filter(Boolean).join(" - ");
      if (asal) {
        const t = pas(asal, "SemiBold", 9.72, 7);
        doc.text(t, cx, top + 103.5, { align: "center" });
      }

      // Baris event: bagian dipisah garis tegak tipis; dikecilkan bila panjang.
      const sela = 7.2;
      const lebar = (u: number) => bagian.reduce((a, b) => (font(b.tebal ? "Bold" : "SemiBold", u), a + doc.getTextWidth(b.teks)), 0) + sela * 2 * Math.max(0, bagian.length - 1);
      let u = 7.56;
      while (lebar(u) > MAKS && u > 5) u -= 0.25;
      let fx = cx - lebar(u) / 2;
      bagian.forEach((b, j) => {
        if (j) {
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.54);
          doc.line(fx + sela, top + 126, fx + sela, top + 133.4);
          fx += sela * 2;
        }
        font(b.tebal ? "Bold" : "SemiBold", u);
        doc.text(b.teks, fx, top + 132.3);
        fx += doc.getTextWidth(b.teks);
      });
    });

    font("Medium", 5.6);
    doc.setTextColor(140, 140, 140);
    doc.text(`Lembar ${l + 1}/${lembar}  ·  Cetak skala 100% (Actual size)  ·  Potong di garis putus-putus`, 15.5, 812);
  }

  return Buffer.from(doc.output("arraybuffer"));
}
