import { fmtDate, fmtDateTime, metric, number, rupiah } from "@/lib/format";
import { StatusBadge } from "@/components/ui";
import type { ColKind } from "./data";

export function formatCell(v: unknown, kind: ColKind = "text") {
  if (v === null || v === undefined || v === "") return kind === "rp" || kind === "pct" || kind === "x" ? "N/A" : "-";
  switch (kind) {
    case "num": return number(Number(v));
    case "rp": return metric(Number(v), "rp");
    case "pct": return metric(Number(v), "pct");
    case "x": return metric(Number(v), "x");
    case "date": return fmtDate(v as Date);
    case "datetime": return fmtDateTime(v as Date);
    case "status": return <StatusBadge status={String(v)} />;
    default: return String(v);
  }
}

export { rupiah };
