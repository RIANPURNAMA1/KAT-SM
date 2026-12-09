"use client";

import { Modal } from "@/components/forms";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

type J = unknown;

function flat(v: J, prefix = "", out: Record<string, string> = {}) {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const [k, x] of Object.entries(v as Record<string, J>)) flat(x, prefix ? `${prefix}.${k}` : k, out);
  } else if (prefix) {
    out[prefix] = v === undefined ? "" : JSON.stringify(v);
  }
  return out;
}

/** Detail audit: data sebelum vs sesudah, field yang berubah disorot. */
export function AuditDetail({ before, after, title }: { before: J; after: J; title: string }) {
  const b = flat(before ?? {});
  const a = flat(after ?? {});
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].sort();
  const hasData = before != null || after != null;
  return (
    <Modal wide title={title} trigger={(open) => <Button variant="ghost" size="sm" onClick={open} disabled={!hasData}>Detail</Button>}>
      {() => (
        <div className="max-h-[65vh] overflow-auto">
          {keys.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada data perubahan.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr><th className="px-3 py-2">Field</th><th className="px-3 py-2">Sebelum</th><th className="px-3 py-2">Sesudah</th></tr>
              </thead>
              <tbody>
                {keys.map((k) => {
                  const changed = b[k] !== a[k];
                  return (
                    <tr key={k} className={cn("border-b border-slate-100 align-top", changed && "bg-amber-50/60")}>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-700">{k}</td>
                      <td className={cn("break-all px-3 py-2 font-mono", changed ? "text-rose-600" : "text-slate-500")}>{b[k] ?? "—"}</td>
                      <td className={cn("break-all px-3 py-2 font-mono", changed ? "text-emerald-700" : "text-slate-500")}>{a[k] ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Modal>
  );
}
