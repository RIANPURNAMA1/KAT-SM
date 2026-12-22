"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check, Clock, History, Users, X } from "lucide-react";
import { Modal } from "@/components/forms";
import { btnClass } from "@/components/ui";
import { cn } from "@/lib/utils";

export type ProposalStep = { key: "sent" | "review" | "publish"; state: "done" | "current" | "failed" | "todo"; text: string };
export type ProposalHistoryItem = { id: number; name: string; schedule: string; eventId: number | null; steps: ProposalStep[] };

const DOT: Record<ProposalStep["state"], string> = {
  done: "bg-emerald-500 text-white",
  current: "bg-amber-400 text-white",
  failed: "bg-rose-500 text-white",
  todo: "bg-slate-200 text-slate-400",
};

/** Tombol "Riwayat" + modal: sampai mana tiap pengajuan event member. */
export function EventProposalHistory({ items }: { items: ProposalHistoryItem[] }) {
  const t = useTranslations("panitia.history");
  return (
    <Modal
      title={t("title")}
      trigger={(open) => (
        <button type="button" onClick={open} className={btnClass("secondary", "md", "max-sm:flex-1")}>
          <History className="h-4 w-4" /> {t("button")}
        </button>
      )}
    >
      {() => (
        <ul className="max-h-[65vh] space-y-3 overflow-y-auto">
          {items.map((p) => (
            <li key={p.id} className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-900">{p.name}</p>
              <p className="text-xs text-slate-500">{p.schedule}</p>
              <ol className="mt-3">
                {p.steps.map((s, i) => {
                  const Icon = s.state === "done" ? Check : s.state === "failed" ? X : Clock;
                  return (
                    <li key={s.key} className="relative flex gap-3 pb-3 last:pb-0">
                      {i < p.steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[11px] top-6 w-px bg-slate-200" />}
                      <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full", DOT[s.state])}><Icon className="h-3.5 w-3.5" /></span>
                      <span className="min-w-0 text-xs leading-relaxed">
                        <span className={cn("block font-semibold", s.state === "todo" ? "text-slate-400" : "text-slate-800")}>{t(`step.${s.key}`)}</span>
                        <span className={cn("block break-words", s.state === "failed" ? "text-rose-600" : "text-slate-500")}>{s.text}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              {p.eventId && (
                <Link href={`/member/events/${p.eventId}/peserta`} className={btnClass("primary", "sm", "mt-3 w-full")}>
                  <Users className="h-3.5 w-3.5" /> {t("seeParticipants")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
