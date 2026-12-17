"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, Globe, Loader2 } from "lucide-react";
import { setLocaleAction } from "@/app/locale-actions";
import { LOCALES, LOCALE_LABEL, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

function useGantiBahasa() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const ganti = (l: Locale) =>
    start(async () => {
      await setLocaleAction(l);
      router.refresh();
    });
  return { pending, ganti };
}

/** Saklar ringkas ID | EN (topbar, halaman login & daftar). */
export function LanguageToggle({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const locale = useLocale();
  const t = useTranslations("common");
  const { pending, ganti } = useGantiBahasa();
  return (
    <div
      role="radiogroup"
      aria-label={t("language")}
      className={cn(
        "inline-flex h-8 items-center gap-0.5 rounded-full p-0.5 text-[11px] font-bold",
        tone === "dark" ? "bg-white/15 text-white ring-1 ring-white/25" : "bg-white text-ink-500 ring-1 ring-slate-200",
        className,
      )}
    >
      {pending ? <Loader2 className="mx-1 h-3.5 w-3.5 animate-spin" /> : <Globe className="mx-1 h-3.5 w-3.5 opacity-70" />}
      {LOCALES.map((l) => {
        const on = l === locale;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={on}
            title={LOCALE_LABEL[l].name}
            disabled={pending || on}
            onClick={() => ganti(l)}
            className={cn(
              "h-7 rounded-full px-2.5 transition-colors",
              on ? (tone === "dark" ? "bg-white text-primary" : "bg-primary text-white") : "hover:opacity-80",
            )}
          >
            {LOCALE_LABEL[l].short}
          </button>
        );
      })}
    </div>
  );
}

/** Pilihan bahasa berbentuk daftar (halaman Pengaturan). */
export function LanguageOptions() {
  const locale = useLocale();
  const { pending, ganti } = useGantiBahasa();
  return (
    <ul role="radiogroup" className="divide-y divide-slate-100">
      {LOCALES.map((l) => {
        const on = l === locale;
        return (
          <li key={l}>
            <button
              type="button"
              role="radio"
              aria-checked={on}
              disabled={pending}
              onClick={() => !on && ganti(l)}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 disabled:opacity-60 sm:px-5"
            >
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-bold", on ? "bg-primary text-white" : "bg-slate-100 text-ink-500")}>
                {LOCALE_LABEL[l].short}
              </span>
              <span className="flex-1 text-sm font-medium text-ink">{LOCALE_LABEL[l].name}</span>
              {pending && !on ? null : on ? <Check className="h-4 w-4 text-primary" /> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
