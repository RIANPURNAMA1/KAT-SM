import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Link2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CopyLink } from "@/app/member/CopyLink";
import { Card } from "@/components/ui";
import { TutorialPesan } from "@/components/affiliate/TutorialPesan";
import { TutorialVideo } from "@/components/affiliate/TutorialVideo";

// Teks ada di help.tutorial.steps.<id> (title, body, tip). `href` = halaman yang dibuka tombol langkah itu.
const STEPS = ["open", "main", "platform", "share", "monitor", "balance"] as const;
const EVENTS = ["free", "paid", "direct"] as const;
const TERMS = ["click", "signup", "paid"] as const;
const TIPS = ["t1", "t2", "t3", "t4"] as const;

const b = (c: React.ReactNode) => <b className="font-semibold text-ink">{c}</b>;

/** Tutorial affiliate langkah demi langkah: ambil link, bagikan, pantau hasil. `program` = program contoh dengan link milik member. */
export async function TutorialAffiliate({ code, program }: { code: string | null; program: { code: string; name: string } | null }) {
  const t = await getTranslations("help.tutorial");
  const path = code && program ? `/r/${code}/${program.code}` : null;
  const programHref = program ? `/member/program/${program.code}` : "/member/program";
  const href: Record<(typeof STEPS)[number], string | null> = {
    open: "/member/program", main: programHref, platform: programHref, share: "/member/tools/amunisi", monitor: `${programHref}?view=pendaftar`, balance: "/member",
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/member/bantuan" className="inline-flex items-center gap-1 text-xs text-ink-500 hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> {t("back")}</Link>
        <h1 className="mt-2 text-[22px] font-bold tracking-tight text-ink lg:text-[28px]">{t("title")}</h1>
        <p className="mt-0.5 text-sm text-ink-500">{t("subtitle")}</p>
      </div>

      {path && program && (
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Link2 className="h-4 w-4 text-primary" /> {t("yourLink.title", { program: program.name })}</p>
          <p className="mt-0.5 text-xs text-ink-500">{t("yourLink.desc")}</p>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-primary-50 p-3">
            <p className="min-w-0 flex-1 truncate font-mono text-xs text-ink-700">{path}</p>
            <CopyLink path={path} solid />
          </div>
        </Card>
      )}

      <Card className="p-4 sm:p-5">
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">{t("video.title")}</h2>
        <p className="mt-0.5 text-xs text-ink-500">{t("video.desc")}</p>
        <TutorialVideo />
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">{t("stepsTitle")}</h2>
        <ol className="mt-4">
          {STEPS.map((id, i) => (
            <li key={id} className="relative flex gap-3 pb-6 last:pb-0">
              {i < STEPS.length - 1 && <span aria-hidden className="absolute bottom-0 left-[15px] top-8 w-px bg-slate-200" />}
              <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-[13px] font-bold text-white">{i + 1}</span>
              <div className="min-w-0 flex-1 pt-1">
                <h3 className="text-[15px] font-semibold text-ink">{t(`steps.${id}.title`)}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-700">{t.rich(`steps.${id}.body`, { b })}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{t.rich(`steps.${id}.tip`, { b })}</p>
                {id === "share" && path && program && <TutorialPesan path={path} program={program.name} />}
                {href[id] && (
                  <Link href={href[id]!} className="mt-3 inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-primary hover:border-primary">{t(`steps.${id}.cta`)} <ArrowRight className="h-3.5 w-3.5" /></Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-tight text-ink"><CalendarDays className="h-[18px] w-[18px] text-primary" /> {t("event.title")}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-700">{t.rich("event.intro", { b })}</p>
        <dl className="mt-3 divide-y divide-slate-100">
          {EVENTS.map((k) => (
            <div key={k} className="py-3">
              <dt className="text-[13px] font-semibold text-ink">{t(`event.${k}.title`)}</dt>
              <dd className="mt-0.5 text-[13px] leading-relaxed text-ink-700">{t.rich(`event.${k}.body`, { b })}</dd>
            </div>
          ))}
        </dl>
        <Link href="/member/events" className="mt-1 inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-primary hover:border-primary">{t("event.cta")} <ArrowRight className="h-3.5 w-3.5" /></Link>
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">{t("terms.title")}</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {TERMS.map((k) => (
            <div key={k}>
              <dt className="text-[13px] font-semibold text-ink">{t(`terms.${k}.title`)}</dt>
              <dd className="mt-0.5 text-[13px] leading-relaxed text-ink-500">{t(`terms.${k}.body`)}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-5 border-t border-slate-100 pt-4 text-[17px] font-semibold tracking-tight text-ink">{t("tips.title")}</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-[13px] leading-relaxed text-ink-700">
          {TIPS.map((k) => <li key={k}>{t.rich(`tips.${k}`, { b })}</li>)}
        </ul>
      </Card>
    </div>
  );
}
