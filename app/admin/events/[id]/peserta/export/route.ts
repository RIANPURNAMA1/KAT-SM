import ExcelJS from "exceljs";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { fmtDateTime } from "@/lib/format";
import { PARTICIPANT_STATUS_LABEL } from "@/lib/services/event";
import { kehadiranPeserta } from "@/lib/services/checkin";
import { routeGuard } from "@/components/f2/guard";

type Answer = { label: string; value: string };
type Row = Prisma.EventParticipantGetPayload<object>;

const GENDER: Record<string, string> = { L: "Laki-laki", P: "Perempuan" };

// Palet warna (ARGB)
const NAVY = "FF14316B";
const BLUE = "FF2F6FED";
const LIGHT = "FFEAF1FE";
const ZEBRA = "FFF6F8FC";
const BORDER = "FFD5DCE8";
const MUTED = "FF5B6785";
const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  REGISTERED: { bg: "FFE0ECFF", fg: "FF1D4ED8" },
  ATTENDED: { bg: "FFDCFCE7", fg: "FF15803D" },
  CANCELLED: { bg: "FFFEE2E2", fg: "FFB91C1C" },
};

const thin = { style: "thin" as const, color: { argb: BORDER } };
const box = { top: thin, left: thin, bottom: thin, right: thin };

/** Ekspor Excel data pendaftar event. Mengikuti filter halaman (q, status); semua baris diekspor, bukan hanya satu halaman. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { admin, res } = await routeGuard("event", "export");
  if (res) return res;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const event = await prisma.event.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true, startAt: true, location: true, capacity: true },
  });
  if (!event) return new Response("Not found", { status: 404 });

  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const status = url.searchParams.get("status")?.trim() ?? "";
  const where: Prisma.EventParticipantWhereInput = {
    eventId: id,
    ...(q ? { OR: [{ name: { contains: q } }, { whatsapp: { contains: q } }, { email: { contains: q } }, { ticketCode: { contains: q } }] } : {}),
    ...(status ? { status } : {}),
  };

  const rows = await prisma.eventParticipant.findMany({ where, orderBy: { createdAt: "desc" }, take: 50_000 });

  // Kolom jawaban custom = gabungan label dari semua peserta (urutan kemunculan), sama seperti di halaman.
  const customLabels: string[] = [];
  for (const p of rows) for (const a of (Array.isArray(p.extra) ? (p.extra as Answer[]) : [])) if (a?.label && !customLabels.includes(a.label)) customLabels.push(a.label);

  const affIds = [...new Set(rows.map((r) => r.affiliateId).filter((x): x is number => x != null))];
  const affs = affIds.length ? await prisma.affiliate.findMany({ where: { id: { in: affIds } }, select: { id: true, name: true, code: true } }) : [];
  const affName = new Map(affs.map((a) => [a.id, `${a.name}${a.code ? ` (${a.code})` : ""}`]));
  const hadirMap = await kehadiranPeserta(id);
  const answers = (p: Row) => new Map((Array.isArray(p.extra) ? (p.extra as Answer[]) : []).map((a) => [a.label, a.value]));

  type Col = { header: string; width: number; align?: "left" | "center"; wrap?: boolean; text?: boolean; value: (p: Row, i: number) => string | number };
  const hadir = (p: Row) => (p.status === "ATTENDED" ? hadirMap.get(p.id) : undefined);
  const cols: Col[] = [
    { header: "No", width: 6, align: "center", value: (_p, i) => i + 1 },
    { header: "Nama", width: 28, value: (p) => p.name },
    { header: "Jenis Kelamin", width: 14, align: "center", value: (p) => (p.gender ? GENDER[p.gender] ?? p.gender : "-") },
    { header: "WhatsApp", width: 18, text: true, value: (p) => p.whatsapp },
    { header: "Email", width: 30, value: (p) => p.email ?? "-" },
    { header: "Provinsi", width: 22, value: (p) => p.province ?? "-" },
    { header: "Kab/Kota", width: 24, value: (p) => p.regency ?? "-" },
    { header: "Alamat", width: 42, wrap: true, value: (p) => p.address ?? "-" },
    { header: "Motivasi", width: 42, wrap: true, value: (p) => p.motivation ?? "-" },
    ...customLabels.map((l): Col => ({ header: l, width: 26, wrap: true, value: (p) => answers(p).get(l) ?? "-" })),
    { header: "Kode Tiket", width: 16, align: "center", value: (p) => p.ticketCode ?? "-" },
    { header: "Dibeli Lewat", width: 28, value: (p) => (p.affiliateId ? affName.get(p.affiliateId) ?? `Member #${p.affiliateId}` : "Pusat") },
    { header: "Terdaftar", width: 20, align: "center", value: (p) => fmtDateTime(p.createdAt) },
    { header: "Status", width: 13, align: "center", value: (p) => PARTICIPANT_STATUS_LABEL[p.status] ?? p.status },
    { header: "Hadir Pukul", width: 20, align: "center", value: (p) => { const h = hadir(p); return h ? fmtDateTime(h.at) : "-"; } },
    { header: "Cara Hadir", width: 15, align: "center", value: (p) => { const h = hadir(p); return h ? (h.via === "QR" ? "Scan QR" : h.via === "PANITIA" ? "Manual panitia" : "Manual admin") : "-"; } },
  ];
  const lastCol = cols.length;
  const statusCol = cols.findIndex((c) => c.header === "Status") + 1;

  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const filterNote = [q && `pencarian "${q}"`, status && `status ${PARTICIPANT_STATUS_LABEL[status] ?? status}`].filter(Boolean).join(", ");

  const wb = new ExcelJS.Workbook();
  wb.creator = "KAT SM";
  wb.created = new Date();
  const ws = wb.addWorksheet("Pendaftar", {
    views: [{ state: "frozen", xSplit: 2, ySplit: 9, showGridLines: false }],
    properties: { defaultRowHeight: 20 },
  });
  ws.columns = cols.map((c) => ({ width: c.width }));

  // Baris judul/informasi digabung selebar tabel.
  const band = (r: number, text: string, opt: { size?: number; bold?: boolean; color?: string; bg?: string; height?: number; italic?: boolean } = {}) => {
    ws.mergeCells(r, 1, r, lastCol);
    const c = ws.getCell(r, 1);
    c.value = text;
    c.font = { name: "Calibri", size: opt.size ?? 11, bold: opt.bold ?? false, italic: opt.italic ?? false, color: { argb: opt.color ?? "FF1F2937" } };
    c.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    if (opt.bg) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: opt.bg } };
    ws.getRow(r).height = opt.height ?? 20;
  };

  band(1, "DATA PENDAFTAR EVENT", { size: 11, bold: true, color: "FFBFD3FF", bg: NAVY, height: 22 });
  band(2, event.name, { size: 18, bold: true, color: "FFFFFFFF", bg: NAVY, height: 34 });
  band(3, `${fmtDateTime(event.startAt)}${event.location ? `   •   ${event.location}` : ""}`, { size: 11, color: "FFE5EDFF", bg: NAVY, height: 22 });
  band(4, "", { bg: BLUE, height: 4 });
  band(5, `Diunduh ${fmtDateTime(new Date())} oleh ${admin.name}${filterNote ? `   •   Filter: ${filterNote}` : "   •   Semua pendaftar"}`, { size: 10, italic: true, color: MUTED, height: 22 });

  // Kartu ringkasan (label di atas, angka di bawah)
  const stats: [string, string | number][] = [
    ["TOTAL DATA", rows.length],
    ["TERDAFTAR", count("REGISTERED")],
    ["HADIR", count("ATTENDED")],
    ["BATAL", count("CANCELLED")],
    ["KAPASITAS", event.capacity ? event.capacity : "Tanpa batas"],
  ];
  stats.forEach(([label, val], i) => {
    const c0 = 2 + i * 2; // tiap kartu selebar dua kolom, mulai kolom B
    ws.mergeCells(6, c0, 6, c0 + 1);
    ws.mergeCells(7, c0, 7, c0 + 1);
    const l = ws.getCell(6, c0), v = ws.getCell(7, c0);
    l.value = label; v.value = val;
    l.font = { name: "Calibri", size: 9, bold: true, color: { argb: MUTED } };
    v.font = { name: "Calibri", size: 18, bold: true, color: { argb: i === 2 ? "FF15803D" : i === 3 ? "FFB91C1C" : NAVY } };
    for (const c of [l, v]) c.alignment = { vertical: "middle", horizontal: "center" };
    for (const rr of [6, 7]) for (const cc of [c0, c0 + 1]) {
      ws.getCell(rr, cc).fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT } };
      ws.getCell(rr, cc).border = {
        top: rr === 6 ? thin : undefined, bottom: rr === 7 ? thin : undefined,
        left: cc === c0 ? thin : undefined, right: cc === c0 + 1 ? thin : undefined,
      };
    }
  });
  ws.getRow(6).height = 18;
  ws.getRow(7).height = 32;
  ws.getRow(8).height = 8;

  // Header tabel
  const HR = 9;
  const head = ws.getRow(HR);
  cols.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = c.header;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BLUE } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = box;
  });
  head.height = 30;

  // Isi tabel
  rows.forEach((p, i) => {
    const r = ws.getRow(HR + 1 + i);
    cols.forEach((c, j) => {
      const cell = r.getCell(j + 1);
      cell.value = c.value(p, i);
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF1F2937" } };
      cell.alignment = { vertical: "top", horizontal: c.align ?? "left", wrapText: !!c.wrap, indent: c.align ? 0 : 1 };
      cell.border = box;
      if (i % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      if (c.text) cell.numFmt = "@";
    });
    const st = STATUS_STYLE[p.status];
    if (st) {
      const sc = r.getCell(statusCol);
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: st.bg } };
      sc.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: st.fg } };
    }
  });

  if (rows.length === 0) {
    ws.mergeCells(HR + 1, 1, HR + 1, lastCol);
    const c = ws.getCell(HR + 1, 1);
    c.value = "Tidak ada data pendaftar untuk filter ini.";
    c.font = { name: "Calibri", size: 11, italic: true, color: { argb: MUTED } };
    c.alignment = { vertical: "middle", horizontal: "center" };
    ws.getRow(HR + 1).height = 36;
  } else {
    ws.autoFilter = { from: { row: HR, column: 1 }, to: { row: HR + rows.length, column: lastCol } };
    const fr = HR + rows.length + 2;
    ws.mergeCells(fr, 1, fr, lastCol);
    const fc = ws.getCell(fr, 1);
    fc.value = `Total ${rows.length} data  •  Dokumen ini bersifat rahasia, hanya untuk keperluan internal.`;
    fc.font = { name: "Calibri", size: 9, italic: true, color: { argb: MUTED } };
    fc.alignment = { horizontal: "left", indent: 1 };
  }

  // Pengaturan cetak: landscape, muat selebar halaman, header tabel diulang tiap halaman.
  ws.pageSetup = {
    orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 },
    printTitlesRow: `${HR}:${HR}`,
  };
  ws.headerFooter.oddFooter = "&L&8KAT SM — Data Pendaftar Event&R&8Halaman &P dari &N";

  await audit(admin, "EXPORT", "event_participant", id, null, { count: rows.length, q: q || undefined, status: status || undefined });
  const buf = await wb.xlsx.writeBuffer();
  const filename = `pendaftar-${event.slug}-${new Date().toISOString().slice(0, 10)}`.replace(/[^\w.-]/g, "_");
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
