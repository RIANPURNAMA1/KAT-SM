import { Clock, RefreshCw, Wrench } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { getLocale, getTranslations } from "next-intl/server";

/** Layar Member Area saat mode maintenance aktif (member tidak bisa mengakses halaman apa pun). */
export async function MaintenanceScreen({ title, message, until }: { title: string; message: string; until: Date | null }) {
  const t = await getTranslations("nav.maintenance");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  return (
    <div className="app-backdrop grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-katsm/5-login.png" alt="Sukses Mendunia — Digital Support System" width={959} height={274} className="h-[60px] w-auto max-w-full" />
        </div>
        <div className="relative overflow-hidden rounded-3xl border border-slate-200/70 bg-white p-8 text-center shadow-card">
          <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-amber-100/60 blur-2xl" />
          <span aria-hidden className="pointer-events-none absolute -bottom-20 -left-10 h-44 w-44 rounded-full bg-sky-100/60 blur-2xl" />
          <div className="relative">
            <span className="relative mx-auto grid h-20 w-20 place-items-center rounded-full bg-amber-50 text-amber-500 ring-8 ring-amber-50/50">
              <Wrench className="h-9 w-9 animate-[spin_6s_linear_infinite]" />
            </span>
            <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" /> {t("badge")}
            </p>
            <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-500">{message}</p>
            {until && (
              <p className="mx-auto mt-5 flex w-fit items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                <Clock className="h-4 w-4 text-slate-400" /> {t("eta")} <b className="text-slate-900">{fmtDateTime(until, locale)} {tc("wib")}</b>
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <a href="/member" className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white hover:opacity-90">
                <RefreshCw className="h-4 w-4" /> {t("retry")}
              </a>
              <form action="/api/auth/affiliate-logout" method="post">
                <button type="submit" className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-medium text-slate-600 hover:bg-slate-50">{tc("logout")}</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
