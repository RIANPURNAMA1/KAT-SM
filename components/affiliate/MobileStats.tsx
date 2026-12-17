import { MousePointerClick, Ticket, UserCheck, Users, type LucideIcon } from "lucide-react";
import type { JoinData } from "@/lib/services/join-program";
import { useLocale, useTranslations } from "next-intl";
import { number } from "@/lib/format";

/** Ringkasan angka kunci (geser ke samping) untuk beranda mobile. */
export function MobileStats({ data }: { data: JoinData }) {
  const t = useTranslations("dashboard.stats");
  const locale = useLocale();
  const n = (v: number) => number(v, locale);
  const clicks = data.programs.reduce((a, r) => a + (r.clicks ?? 0), 0);
  const leads = data.programs.reduce((a, r) => a + (r.leads ?? 0), 0);
  const tickets = data.events.reduce((a, r) => a + (r.tickets ?? 0), 0);
  const items: { label: string; value: number; icon: LucideIcon; tone: string }[] = [
    { label: t("linkClicks"), value: clicks, icon: MousePointerClick, tone: "bg-sky-50 text-sky-600" },
    { label: t("leads"), value: leads, icon: Users, tone: "bg-amber-50 text-amber-600" },
    { label: t("joinProgram"), value: data.total, icon: UserCheck, tone: "bg-emerald-50 text-emerald-600" },
    { label: t("ticketsSold"), value: tickets, icon: Ticket, tone: "bg-violet-50 text-violet-600" },
  ];
  return (
    <section className="rv" style={{ "--d": "60ms" } as React.CSSProperties}>
      <div className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
        {items.map((s) => (
          <div key={s.label} className="flex w-[138px] shrink-0 snap-start items-center gap-3 rounded-[22px] border border-white/80 bg-white p-3 shadow-card">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${s.tone}`}><s.icon className="h-5 w-5" strokeWidth={1.9} /></span>
            <span className="min-w-0 leading-tight"><b className="block text-[19px] font-extrabold text-ink">{n(s.value)}</b><span className="block truncate text-[10.5px] text-ink-500">{s.label}</span></span>
          </div>
        ))}
      </div>
    </section>
  );
}
