import { getTranslations } from "next-intl/server";
import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { addCommitteeMember, removeCommitteeMember } from "@/app/member/proposal-actions";
import { anggotaPanitia } from "@/lib/services/event-proposer";
import { Panel } from "@/components/affiliate/Panel";
import { Input } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";

/** Anggota panitia event. Hanya pengaju (owner) yang bisa menambah / menghapus. */
export async function CommitteeCard({ eventId, owner, selfId }: { eventId: number; owner: boolean; selfId: number }) {
  const t = await getTranslations("panitia.committee");
  const members = await anggotaPanitia(eventId);
  // Pilihan hanya nama + kode; diri sendiri dan yang sudah jadi panitia tidak ditawarkan lagi.
  const options = owner
    ? await prisma.affiliate.findMany({
        where: { status: "APPROVED", code: { not: null }, id: { notIn: [selfId, ...members.map((m) => m.affiliateId)] } },
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      })
    : [];
  const listId = `calon-panitia-${eventId}`;

  return (
    <Panel className="p-4">
      <h2 className="text-[15px] font-semibold text-slate-900">{t("title")}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{owner ? t("descOwner") : t("descMember")}</p>

      {owner && (
        <ActionForm action={addCommitteeMember} resetOnSuccess className="mt-3 space-y-2">
          <input type="hidden" name="eventId" value={eventId} />
          <div className="flex flex-wrap gap-2">
            <Input name="member" list={listId} required disabled={!options.length} autoComplete="off" aria-label={t("selectPlaceholder")} placeholder={options.length ? t("selectPlaceholder") : t("noOptions")} className="min-w-[180px] flex-1" />
            <datalist id={listId}>{options.map((o) => <option key={o.id} value={`${o.name} (${o.code})`} />)}</datalist>
            <SubmitButton size="md"><UserPlus className="h-4 w-4" /> {t("add")}</SubmitButton>
          </div>
        </ActionForm>
      )}

      {members.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500">{t("empty")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {members.map((m) => (
            <li key={m.affiliateId} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-slate-900">{m.name}{m.affiliateId === selfId ? ` · ${t("you")}` : ""}</p>
                {m.code && <p className="font-mono text-[11px] text-slate-500">{m.code}</p>}
              </div>
              {owner && <ActionButton action={removeCommitteeMember} fields={{ eventId, memberId: m.affiliateId }} label={t("remove")} variant="danger" confirm={t("removeConfirm", { name: m.name })} />}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
