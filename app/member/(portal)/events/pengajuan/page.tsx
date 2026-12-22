import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, CheckCircle2, Hourglass, PauseCircle, Users, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { fmtDateTime, number } from "@/lib/format";
import { categoryLabels } from "@/lib/services/event-category";
import { eventDibantu } from "@/lib/services/event-proposer";
import { OPEN_PROPOSAL_STATUSES, PROPOSAL_CATEGORY, type ProposalStatus } from "@/lib/services/event-proposal";
import { btnClass, Card, PageHeader } from "@/components/ui";
import { EventProposalForm } from "@/components/affiliate/EventProposalForm";

export async function generateMetadata() {
  const t = await getTranslations("panitia");
  return { title: t("title") };
}
export const dynamic = "force-dynamic";

const STATUS_UI = {
  PENDING: { Icon: Hourglass, tone: "bg-amber-50 text-amber-600" },
  ON_HOLD: { Icon: PauseCircle, tone: "bg-violet-50 text-violet-600" },
  APPROVED: { Icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-600" },
  REJECTED: { Icon: XCircle, tone: "bg-rose-50 text-rose-600" },
} as const;

export default async function EventProposalPage() {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const t = await getTranslations("panitia");
  const locale = await getLocale();
  const [proposals, labels, helping] = await Promise.all([
    prisma.eventProposal.findMany({ where: { affiliateId: aff.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    categoryLabels(),
    eventDibantu(aff.id),
  ]);
  const waiting = proposals.some((p) => OPEN_PROPOSAL_STATUSES.includes(p.status as ProposalStatus));

  return (
    <div className="space-y-4">
      <Link href="/member/events" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> {t("back")}</Link>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      {!waiting && (
        <Card className="p-5">
          <h2 className="text-[16px] font-semibold text-ink">{t("form.title")}</h2>
          <p className="mb-4 mt-0.5 text-xs text-slate-500">{t("form.intro")}</p>
          <EventProposalForm categoryLabel={labels[PROPOSAL_CATEGORY] ?? "Seminar"} />
        </Card>
      )}

      {helping.map((e) => (
        <Card key={`h${e.id}`} className="flex items-start gap-3 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sky-50 text-sky-600"><Users className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1 text-sm leading-relaxed text-slate-600">
            <p className="font-semibold text-ink">{e.name}</p>
            <p>{t("participants.helping")}</p>
            <p className="text-xs text-slate-500">{fmtDateTime(e.startAt, locale)}{e.location ? ` · ${e.location}` : ""}</p>
            <Link href={`/member/events/${e.id}/peserta`} className={btnClass("primary", "md", "mt-3 max-sm:w-full")}><Users className="h-4 w-4" /> {t("history.seeParticipants")}</Link>
          </div>
        </Card>
      ))}

      {proposals.map((p) => {
        const status = p.status as ProposalStatus;
        const ui = STATUS_UI[status];
        return (
          <Card key={p.id} className="flex items-start gap-3 p-5">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${ui.tone}`}><ui.Icon className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1 text-sm leading-relaxed text-slate-600">
              <p className="font-semibold text-ink">{p.name}</p>
              <p>{t(`status.${status}`)}</p>
              <p className="text-xs text-slate-500">{fmtDateTime(p.startAt, locale)}{p.location ? ` · ${p.location}` : ""} · {t("seats", { count: number(p.capacity, locale) })}</p>
              {p.reviewNote && <p className={`mt-1 ${status === "ON_HOLD" ? "text-violet-700" : "text-rose-600"}`}>{t("adminNote", { note: p.reviewNote })}</p>}
              {status === "APPROVED" && p.eventId && (
                <Link href={`/member/events/${p.eventId}/peserta`} className={btnClass("primary", "md", "mt-3 max-sm:w-full")}>
                  <Users className="h-4 w-4" /> {t("history.seeParticipants")}
                </Link>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
