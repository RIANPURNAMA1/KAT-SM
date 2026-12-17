"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { EmptyRow, Table, Td, Th, THead } from "@/components/ui";
import type { IsianPeserta } from "@/lib/event-form";
import { intlLocale } from "@/i18n/config";

export type PesertaRow = {
  key: string; name: string; wa: string; ticket: string | null; invoice: string | null;
  status: string; tone: string; at: string; isian: IsianPeserta[];
};

const waLink = (no: string) => `https://wa.me/${no.replace(/\D/g, "").replace(/^0/, "62")}`;
const waktu = (iso: string, loc: string) => new Date(iso).toLocaleString(intlLocale(loc), { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * Tabel peserta event dari member. Kolom isian mengikuti form pendaftaran event
 * (label & urutan sesuai setelan admin, termasuk pertanyaan tambahan).
 */
export function EventPesertaList({ rows }: { rows: PesertaRow[] }) {
  const t = useTranslations("events");
  const loc = useLocale();
  const [q, setQ] = useState("");

  // Kolom isian: gabungan label dari semua peserta, urutan sesuai form.
  const kolom = useMemo(() => {
    const out: { label: string; wide: boolean; wa: boolean }[] = [];
    for (const r of rows) for (const x of r.isian) {
      if (!out.some((k) => k.label === x.label)) out.push({ label: x.label, wide: Boolean(x.wide), wa: x.value === r.wa || /whatsapp/i.test(x.label) });
    }
    return out;
  }, [rows]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter((r) => [r.name, r.wa, r.ticket ?? "", r.invoice ?? "", ...r.isian.map((x) => x.value)].some((v) => v.toLowerCase().includes(t)));
  }, [rows, q]);

  const total = kolom.length + 5;
  return (
    <div className="mt-3">
      {rows.length > 5 && (
        <div className="relative mb-3 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("pesertaList.searchPlaceholder")} className="h-9 w-full rounded-full border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-primary" />
        </div>
      )}
      <Table className="px-0">
        <THead>
          <tr>
            <Th>{t("cols.name")}</Th>
            {kolom.map((k) => <Th key={k.label}>{k.label}</Th>)}
            <Th>{t("cols.ticket")}</Th><Th>{t("cols.invoice")}</Th><Th>{t("cols.status")}</Th><Th>{t("cols.registeredAt")}</Th>
          </tr>
        </THead>
        <tbody>
          {rows.length === 0 && <EmptyRow colSpan={total} text={t("pesertaList.empty")} />}
          {rows.length > 0 && list.length === 0 && <EmptyRow colSpan={total} text={t("pesertaList.noMatch")} />}
          {list.map((r) => (
            <tr key={r.key}>
              <Td className="whitespace-nowrap font-semibold text-ink">{r.name}</Td>
              {kolom.map((k) => {
                const v = r.isian.find((x) => x.label === k.label)?.value ?? "";
                if (!v) return <Td key={k.label} className="text-slate-300">-</Td>;
                if (k.wa) return (
                  <Td key={k.label} className="whitespace-nowrap font-mono text-xs">
                    <a href={waLink(v)} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">{v}</a>
                  </Td>
                );
                return <Td key={k.label} className={k.wide ? "min-w-[14rem] max-w-[22rem] whitespace-pre-line break-words" : "whitespace-nowrap"}>{v}</Td>;
              })}
              <Td className="whitespace-nowrap font-mono text-xs">{r.ticket ?? "-"}</Td>
              <Td className="whitespace-nowrap font-mono text-xs">{r.invoice ?? "-"}</Td>
              <Td><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${r.tone}`}>{r.status}</span></Td>
              <Td className="whitespace-nowrap">{waktu(r.at, loc)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
