import Link from "next/link";
import { BarChart3, Briefcase, CalendarDays, ChevronDown, GraduationCap, LayoutGrid, Link2, Rocket, Settings, UserRound, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("help");
  return { title: t("metaTitle") };
}

// Teks tiap panduan ada di help.guides.<id> (title, intro, steps.s1..sN); `steps` = jumlah langkah.
const GUIDES: { id: string; icon: LucideIcon; tone: string; href: string; steps: number }[] = [
  { id: "dashboard", icon: LayoutGrid, tone: "bg-primary/10 text-primary", href: "/member", steps: 5 },
  { id: "links", icon: Link2, tone: "bg-sky-50 text-sky-600", href: "/member", steps: 4 },
  { id: "program", icon: Briefcase, tone: "bg-emerald-50 text-emerald-600", href: "/member/program", steps: 3 },
  { id: "events", icon: CalendarDays, tone: "bg-violet-50 text-violet-600", href: "/member/events", steps: 4 },
  { id: "tools", icon: Wrench, tone: "bg-amber-50 text-amber-600", href: "/member/tools", steps: 2 },
  { id: "kelas", icon: GraduationCap, tone: "bg-rose-50 text-rose-600", href: "/member/kelas", steps: 3 },
  { id: "saldo", icon: Wallet, tone: "bg-cyan-50 text-cyan-600", href: "/member", steps: 3 },
  { id: "adsReport", icon: BarChart3, tone: "bg-slate-100 text-slate-600", href: "/member/laporan-iklan", steps: 1 },
  { id: "profile", icon: UserRound, tone: "bg-indigo-50 text-indigo-600", href: "/member/profil", steps: 2 },
  { id: "settings", icon: Settings, tone: "bg-slate-100 text-slate-600", href: "/member/pengaturan", steps: 3 },
];

// Kunci FAQ: help.faq.<id>.q / .a
const FAQ = ["q1", "q2", "q3", "q4"] as const;

export default async function AffiliateHelp() {
  const t = await getTranslations("help");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ink lg:text-[28px]">{t("title")}</h1>
        <p className="mt-0.5 text-sm text-ink-500">{t("subtitle")}</p>
      </div>

      <Link href="/member/bantuan/tutorial" className="logo-grad-hero flex items-center gap-3 rounded-2xl p-4 text-white transition active:scale-[.99]">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/15"><Rocket className="h-5 w-5" strokeWidth={1.9} /></span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[15px] font-semibold">{t("tutorial.card.title")}</span>
          <span className="mt-0.5 block text-xs text-white/80">{t("tutorial.card.desc")}</span>
        </span>
        <span className="hidden h-8 shrink-0 items-center rounded-full bg-white px-3 text-xs font-semibold text-[#2A5AAA] sm:inline-flex">{t("tutorial.card.cta")}</span>
      </Link>

      <div className="grid items-start gap-3 xl:grid-cols-2">
        {GUIDES.map((g) => {
          const title = t(`guides.${g.id}.title`);
          return (
          <Card key={g.id} className="overflow-hidden">
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${g.tone}`}><g.icon className="h-5 w-5" strokeWidth={1.9} /></span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block text-[15px] font-semibold text-ink">{title}</span>
                  <span className="block truncate text-xs text-ink-500">{t(`guides.${g.id}.intro`)}</span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-ink-500 transition-transform group-open:rotate-180" />
              </summary>
              <div className="border-t border-slate-100 px-4 pb-4 pt-3">
                <ul className="list-disc space-y-2 pl-5 text-[13px] leading-relaxed text-ink-700">
                  {Array.from({ length: g.steps }, (_, i) => <li key={i}>{t(`guides.${g.id}.steps.s${i + 1}`)}</li>)}
                </ul>
                <Link href={g.href} className="mt-3 inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-primary hover:border-primary">{t("open", { title })}</Link>
              </div>
            </details>
          </Card>
          );
        })}
      </div>

      <Card className="p-4">
        <h2 className="text-[15px] font-semibold text-ink">{t("faqTitle")}</h2>
        <div className="mt-2 divide-y divide-slate-100">
          {FAQ.map((k) => (
            <details key={k} className="group py-2.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                {t(`faq.${k}.q`)}<ChevronDown className="h-4 w-4 shrink-0 text-ink-500 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-500">{t(`faq.${k}.a`)}</p>
            </details>
          ))}
        </div>
      </Card>
    </div>
  );
}
