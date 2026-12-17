"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Route } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { FunnelAngka, FunnelKey } from "@/lib/services/funnel";
import { number } from "@/lib/format";

type Langkah = { key: FunnelKey; label: string; hint: string };
type Rentang = { key: string; label: string };

/** Saran singkat untuk tahap dengan penurunan terbesar (kunci = tahap tujuan); teks di pesan `dashboard.funnel.advice.<kunci>`. */
const SARAN: ReadonlySet<FunnelKey> = new Set<FunnelKey>(["lihat_lp", "klik_daftar", "buka_form", "mulai_isi", "kirim", "bayar"]);

/**
 * Kartu "Perjalanan Calon Peserta": funnel link BDK member dari klik link sampai bayar.
 * Data dari server (7/30/90 hari), pilihan rentang hanya di browser.
 */
export function FunnelCard({ data, langkah, rentang }: { data: Record<string, FunnelAngka>; langkah: readonly Langkah[]; rentang: readonly Rentang[] }) {
  const t = useTranslations("dashboard.funnel");
  const locale = useLocale();
  const n = (v: number) => number(v, locale);
  // Label/hint tahap diterjemahkan per kunci (data label dari lib dipakai bersama admin).
  const stepLabel = (k: FunnelKey) => t(`steps.${k}.label`);
  const [aktif, setAktif] = useState(rentang[1]?.key ?? rentang[0].key);
  const [hidden, setHidden] = useState(true); // default tersembunyi, sama dengan Tracking Peserta
  const angka = data[aktif];

  const { max, turun, kosong } = useMemo(() => {
    const vals = langkah.map((l) => angka[l.key]);
    let turun: { idx: number; hilang: number; dari: number } | null = null;
    for (let i = 1; i < vals.length; i++) {
      const hilang = vals[i - 1] - vals[i];
      if (hilang > 0 && (!turun || hilang > turun.hilang)) turun = { idx: i, hilang, dari: vals[i - 1] };
    }
    return { max: Math.max(1, ...vals), turun, kosong: vals.every((v) => v === 0) };
  }, [angka, langkah]);

  const awal = angka[langkah[0].key];
  const akhir = angka[langkah[langkah.length - 1].key];

  return (
    <div className="dcard dark-edge min-w-0 !rounded-xl border border-slate-200/70 bg-white p-4 shadow-card">
      <button type="button" onClick={() => setHidden((h) => !h)} aria-expanded={!hidden} className="flex w-full items-center gap-3 text-left">
        <span className="grid h-10 w-10 shrink-0 place-items-center !rounded-xl bg-primary-50 text-primary"><Route className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[15px] font-semibold text-ink">{t("title")}</span>
          <span className="mt-0.5 block text-xs text-ink-500">{t("program")}{hidden ? t("tapToOpen") : t("clickToPay")}</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-ink-500 transition-transform ${hidden ? "" : "rotate-180"}`} />
      </button>

      {!hidden && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          {/* Rentang waktu: tab teks bergaris bawah, rata penuh di mobile */}
          <div role="tablist" aria-label={t("rangeLabel")} className="flex border-b border-slate-100 text-[13px] sm:gap-5">
            {rentang.map((r) => (
              <button
                key={r.key}
                type="button"
                role="tab"
                aria-selected={aktif === r.key}
                onClick={() => setAktif(r.key)}
                className={`-mb-px flex-1 border-b-2 pb-2 text-center font-medium transition-colors sm:flex-none ${aktif === r.key ? "border-primary text-ink" : "border-transparent text-ink-500 hover:text-ink"}`}
              >
                {t("range", { days: r.key })}
              </button>
            ))}
          </div>

          {kosong ? (
            <p className="py-8 text-center text-[13px] text-ink-500">{t("empty")}</p>
          ) : (
            <>
              {/* Ringkasan: 3 angka sejajar, tidak turun baris di layar sempit */}
              <dl className="mt-4 grid grid-cols-3 divide-x divide-slate-100 rounded-xl bg-slate-50 py-3 text-center">
                {[
                  { k: t("clicks"), v: n(awal) },
                  { k: t("paid"), v: n(akhir) },
                  { k: t("conversion"), v: awal > 0 ? `${Math.min(100, Math.round((akhir / awal) * 100))}%` : "–" },
                ].map((x) => (
                  <div key={x.k} className="px-2">
                    <dt className="text-[11px] text-ink-500">{x.k}</dt>
                    <dd className="mt-0.5 text-lg font-semibold tabular-nums leading-tight text-ink">{x.v}</dd>
                  </div>
                ))}
              </dl>

              {/* Tahap: nama + angka satu baris, bar penuh di bawahnya */}
              <ol className="mt-4 space-y-3">
                {langkah.map((l, i) => {
                  const v = angka[l.key];
                  const prev = i > 0 ? angka[langkah[i - 1].key] : null;
                  const conv = prev && v <= prev ? `${Math.round((v / prev) * 100)}%` : i === 0 ? "" : "–";
                  const bocor = turun?.idx === i;
                  return (
                    <li key={l.key} title={t(`steps.${l.key}.hint`)}>
                      <div className="flex items-baseline gap-2">
                        <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{stepLabel(l.key)}</span>
                        <span className="text-[13.5px] font-semibold tabular-nums text-ink">{n(v)}</span>
                        <span className={`w-10 text-right text-xs tabular-nums ${bocor ? "font-semibold text-rose-600" : "text-ink-500"}`}>{conv}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${bocor ? "bg-rose-400" : i >= 5 ? "bg-emerald-500" : "bg-primary"}`}
                          style={{ width: `${v > 0 ? Math.max(3, (v / max) * 100) : 0}%`, transition: "width .6s cubic-bezier(.22,1,.36,1)" }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>

              {turun && (
                <p className="mt-4 border-t border-slate-100 pt-3 text-[12.5px] leading-relaxed text-ink-500">
                  <span className="font-medium text-ink">
                    {t("dropoff", { lost: n(turun.hilang), from: n(turun.dari), step: stepLabel(langkah[turun.idx].key) })}
                  </span>{" "}
                  {SARAN.has(langkah[turun.idx].key) ? t(`advice.${langkah[turun.idx].key}`) : null}
                </p>
              )}
            </>
          )}

          <p className="mt-3 text-[11px] text-ink-500/80">{t("footnote")}</p>
        </div>
      )}
    </div>
  );
}
