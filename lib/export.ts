import ExcelJS from "exceljs";

export interface ExportColumn<T> {
  header: string;
  value: (row: T) => string | number | Date | null | undefined;
  width?: number;
}

/** Buat file XLSX sebagai Response unduhan. Dipakai semua fitur "Ekspor". */
export async function xlsxResponse<T>(filename: string, sheet: string, columns: ExportColumn<T>[], rows: T[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "KAT SM";
  const ws = wb.addWorksheet(sheet.slice(0, 31));
  ws.columns = columns.map((c) => ({ header: c.header, width: c.width ?? Math.max(12, c.header.length + 4) }));
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F6FED" } };
  for (const r of rows) ws.addRow(columns.map((c) => c.value(r) ?? ""));
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename.replace(/[^\w.-]/g, "_")}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
