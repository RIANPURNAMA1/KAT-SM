import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, CalendarDays, MapPin, Search, FileText, Printer } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentAffiliate } from "@/lib/affiliate-auth";
import { aksesPanitia } from "@/lib/services/event-proposer";
import { CommitteeCard } from "@/components/affiliate/CommitteeCard";
import { fmtDateTime, number } from "@/lib/format";
import { Panel } from "@/components/affiliate/Panel";
import { ProposerCheckinCard } from "@/components/affiliate/ProposerCheckinCard";
import { ActionButton } from "@/components/forms";
import { setProposerAttendance } from "@/app/member/proposal-actions";
import { btnClass, Input, Select, Table, Td, Th, THead } from "@/components/ui";
import { kehadiranPeserta } from "@/lib/services/checkin";

/** Fitur anggota panitia (tambah / hapus panitia) disembunyikan sementara. Ubah ke true untuk menampilkan lagi. */
const TAMPILKAN_PANITIA = false;

export async function generateMetadata() {
  const t = await getTranslations("panitia.participants");
  return { title: t("title") };
}
export const dynamic = "force-dynamic";

const LIMIT = 500;
const STATUSES = ["REGISTERED", "ATTENDED", "CANCELLED"];
type Answer = { label: string; value: string };

/** Seluruh peserta event (dari semua member), khusus panitia: pengaju & anggota yang ia tambahkan. */
export default async function ProposerParticipantsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const aff = await getCurrentAffiliate();
  if (!aff || aff.status !== "APPROVED") redirect("/member");
  const eventId = Number((await params).id) || 0;
  const akses = await aksesPanitia(eventId);
  const event = akses ? await prisma.event.findUnique({ where: { id: eventId } }) : null;
  if (!akses || !event) notFound();

  const t = await getTranslations("panitia.participants");
  const ts = await getTranslations("events.detail.participants.status");
  const loc = await getLocale();
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""; };
  const q = one("q").slice(0, 100);
  const status = STATUSES.includes(one("status")) ? one("status") : "";
  const filtered = !!(q || status);
  const perMember = one("view") === "member";
  const viewHref = (view: string) => {
    const p = new URLSearchParams({ ...(view ? { view } : {}), ...(q ? { q } : {}), ...(status ? { status } : {}) }).toString();
    return `/member/events/${eventId}/peserta${p ? `?${p}` : ""}`;
  };
  const where = {
    eventId: event.id,
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { whatsapp: { contains: q } }, { email: { contains: q } }, { ticketCode: { contains: q } }] } : {}),
  };
  const active = { eventId: event.id, status: { not: "CANCELLED" } };
  const [rows, total, attended, hadirMap] = await Promise.all([
    prisma.eventParticipant.findMany({ where, orderBy: { createdAt: "desc" }, take: LIMIT }),
    prisma.eventParticipant.count({ where: active }),
    prisma.eventParticipant.count({ where: { eventId: event.id, status: "ATTENDED" } }),
    kehadiranPeserta(event.id),
  ]);
  const members = await prisma.affiliate.findMany({ where: { id: { in: [...new Set(rows.flatMap((r) => (r.affiliateId ? [r.affiliateId] : [])))] } }, select: { id: true, name: true, code: true } });
  const memberName = new Map(members.map((m) => [m.id, `${m.name}${m.code ? ` (${m.code})` : ""}`]));
  // Kolom jawaban bidang custom form pendaftaran = gabungan label dari semua peserta.
  const answersOf = (extra: unknown) => (Array.isArray(extra) ? (extra as Answer[]) : []);
  const customLabels = [...new Set(rows.flatMap((r) => answersOf(r.extra).map((a) => a.label)).filter(Boolean))];
  const columns = (perMember ? 13 : 14) + customLabels.length;
  // Kelompok per member pembawa peserta; terbanyak di atas, pendaftar langsung (0) paling bawah.
  const byMember = new Map<number, typeof rows>();
  for (const r of rows) {
    const key = r.affiliateId && memberName.has(r.affiliateId) ? r.affiliateId : 0;
    byMember.set(key, [...(byMember.get(key) ?? []), r]);
  }
  const activeCount = (list: typeof rows) => list.filter((r) => r.status !== "CANCELLED").length;
  const groups = [...byMember].sort(([a, x], [b, y]) => Number(a === 0) - Number(b === 0) || activeCount(y) - activeCount(x));
  const sections: [number, typeof rows][] = perMember ? groups : [[-1, rows]];

  return (
    <div className="space-y-4">
      <Link href="/member/events" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> {t("back")}</Link>
      <Panel className="p-4">
        <h1 className="text-lg font-bold leading-snug text-slate-900">{event.name}</h1>
        <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-600"><CalendarDays className="mt-px h-3.5 w-3.5 shrink-0 text-primary" />{fmtDateTime(event.startAt, loc)} WIB</p>
        {event.location && <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600"><MapPin className="mt-px h-3.5 w-3.5 shrink-0 text-primary" />{event.location}</p>}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[[t("registered"), total], [t("attended"), attended], [t("capacity"), event.capacity]].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 px-2 py-2.5">
              <p className="text-lg font-bold leading-none tabular-nums text-slate-900">{number(Number(value), loc)}</p>
              <p className="mt-1 text-[11px] text-slate-500">{label}</p>
            </div>
          ))}
        </div>
      </Panel>

      <ProposerCheckinCard eventId={event.id} published={event.status === "PUBLISHED" || event.status === "COMPLETED"} attended={attended} total={total} canManage={akses.owner} />

      <Panel className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{t("badgeTitle")}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{t("badgeDesc")}</p>
        {total > 0 ? (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:flex">
            <a href={`/member/events/${event.id}/peserta/badge`} download className={btnClass("primary", "sm")}><FileText className="h-3.5 w-3.5" /> {t("badgePdf")}</a>
            <a href={`/member/events/${event.id}/peserta/badge?cetak=1`} target="_blank" className={btnClass("secondary", "sm")}><Printer className="h-3.5 w-3.5" /> {t("badgePrint")}</a>
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">{t("empty")}</p>
        )}
      </Panel>

      {TAMPILKAN_PANITIA && <CommitteeCard eventId={event.id} owner={akses.owner} selfId={aff.id} />}

      <Panel className="p-4">
        <h2 className="text-[15px] font-semibold text-slate-900">{t("title")}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{t("desc")}</p>
        <nav className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1 sm:inline-grid">
          {([["", t("viewAll"), rows.length], ["member", t("viewMember"), groups.length]] as const).map(([view, label, count]) => {
            const activeTab = (view === "member") === perMember;
            return (
              <Link key={view} href={viewHref(view)} scroll={false} aria-current={activeTab ? "page" : undefined} className={`flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${activeTab ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
                {label}
                <span className={`rounded-full px-1.5 py-px text-[10px] tabular-nums ${activeTab ? "bg-primary text-white" : "bg-slate-200 text-slate-600"}`}>{number(count, loc)}</span>
              </Link>
            );
          })}
        </nav>
        <form className="mt-3 flex flex-wrap gap-2">
          {perMember && <input type="hidden" name="view" value="member" />}
          <Input name="q" defaultValue={q} placeholder={t("search")} aria-label={t("search")} className="min-w-[200px] flex-1" />
          <Select name="status" defaultValue={status} aria-label={t("status")} className="w-auto">
            <option value="">{t("allStatus")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{ts(s)}</option>)}
          </Select>
          <button type="submit" className={btnClass("secondary", "md")}><Search className="h-4 w-4" /> {t("apply")}</button>
        </form>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{filtered ? t("notFound") : t("empty")}</p>
        ) : (
          <Table className="mt-3 px-0 pb-0">
            <THead>
              <tr>
                <Th className="sticky left-0 z-10">{t("name")}</Th><Th>{t("gender")}</Th><Th>WhatsApp</Th><Th>Email</Th><Th>{t("province")}</Th><Th>{t("city")}</Th><Th>{t("address")}</Th><Th>{t("motivation")}</Th>
                {customLabels.map((l) => <Th key={l}>{l}</Th>)}
                <Th>{t("ticketCode")}</Th>{!perMember && <Th>{t("boughtVia")}</Th>}<Th>{t("registeredAt")}</Th><Th>{t("status")}</Th><Th>{t("attendedAt")}</Th><Th>{t("action")}</Th>
              </tr>
            </THead>
            {sections.map(([key, list]) => (
              <tbody key={key}>
                {perMember && (
                  <tr className="bg-sky-50">
                    <th colSpan={columns} scope="colgroup" className="px-3 py-2 text-left text-[13px] font-semibold text-slate-900">
                      {/* sticky: nama member tetap terlihat saat tabel digeser ke samping */}
                      <span className="sticky left-3 inline-block">
                        {key ? memberName.get(key) : t("central")}{key === aff.id ? ` · ${t("you")}` : ""}
                        <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[10.5px] font-bold text-white">{t("count", { count: activeCount(list) })}</span>
                        {list.length > activeCount(list) && <span className="ml-1.5 text-[11px] font-medium text-slate-500">{t("cancelledCount", { count: list.length - activeCount(list) })}</span>}
                      </span>
                    </th>
                  </tr>
                )}
                {list.map((r) => {
                  const ex = new Map(answersOf(r.extra).map((a) => [a.label, a.value]));
                  const hadir = r.status === "ATTENDED" ? hadirMap.get(r.id) : undefined;
                  return (
                    <tr key={r.id} className="align-top">
                      <Td className="sticky left-0 z-10 whitespace-nowrap font-semibold text-slate-900">{r.name}</Td>
                      <Td className="whitespace-nowrap">{r.gender === "L" ? t("male") : r.gender === "P" ? t("female") : r.gender ?? "-"}</Td>
                      <Td className="whitespace-nowrap">{r.whatsapp}</Td>
                      <Td className="whitespace-nowrap">{r.email ?? "-"}</Td>
                      <Td className="whitespace-nowrap">{r.province ?? "-"}</Td>
                      <Td className="whitespace-nowrap">{r.regency ?? "-"}</Td>
                      <Td className="min-w-[200px] text-xs">{r.address ?? "-"}</Td>
                      <Td className="min-w-[200px] text-xs">{r.motivation ?? "-"}</Td>
                      {customLabels.map((l) => <Td key={l} className="min-w-[120px] text-xs">{ex.get(l) ?? "-"}</Td>)}
                      <Td className="whitespace-nowrap font-mono text-xs">{r.ticketCode ?? "-"}</Td>
                      {!perMember && <Td className="whitespace-nowrap text-xs">{r.affiliateId ? memberName.get(r.affiliateId) ?? `Member #${r.affiliateId}` : t("central")}</Td>}
                      <Td className="whitespace-nowrap text-xs">{fmtDateTime(r.createdAt, loc)}</Td>
                      <Td><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${r.status === "CANCELLED" ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-700"}`}>{ts.has(r.status) ? ts(r.status) : r.status}</span></Td>
                      <Td className="whitespace-nowrap text-xs">{hadir ? (<>{fmtDateTime(hadir.at, loc)}<span className="block text-[11px] text-slate-400">{hadir.via === "QR" ? t("viaQr") : hadir.via === "PANITIA" ? t("viaCommittee") : t("viaAdmin")}</span></>) : "-"}</Td>
                      <Td>
                        {r.status === "REGISTERED" ? <ActionButton action={setProposerAttendance} fields={{ eventId: event.id, id: r.id, status: "ATTENDED" }} label={t("markAttended")} variant="success" />
                          : r.status === "ATTENDED" ? <ActionButton action={setProposerAttendance} fields={{ eventId: event.id, id: r.id, status: "REGISTERED" }} label={t("reset")} confirm={t("resetConfirm", { name: r.name })} />
                          : "-"}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </Table>
        )}
        {rows.length === LIMIT && <p className="mt-2 text-[11px] text-slate-500">{t("limited", { count: LIMIT })}</p>}
      </Panel>
    </div>
  );
}
