import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { resolvePeriod } from "@/lib/period";
import { MODULES } from "@/lib/permissions";
import { Badge, Card, EmptyRow, PageHeader, THead, Table, Td, Th } from "@/components/ui";
import { FilterBar, FilterSelect, Pagination, pageOf, sp1, type SP } from "@/components/list";
import { PeriodFilter } from "@/components/PeriodFilter";
import { AuditDetail } from "./AuditDetail";

export const metadata = { title: "Audit Log" };

const MODULE_OPTIONS: [string, string][] = [["auth", "Autentikasi"], ...Object.entries(MODULES)];

export default async function AuditPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage("audit");
  const sp = await searchParams;
  const { skip, take } = pageOf(sp);
  const period = resolvePeriod({ period: sp1(sp, "period"), from: sp1(sp, "from"), to: sp1(sp, "to") }, "all");
  const q = sp1(sp, "q");
  const where: Prisma.AuditLogWhereInput = {
    createdAt: { gte: period.from, lt: period.to },
    ...(sp1(sp, "module") ? { module: sp1(sp, "module") } : {}),
    ...(sp1(sp, "action") ? { action: { contains: sp1(sp, "action") } } : {}),
    ...(q ? { OR: [{ actorName: { contains: q } }, { recordId: { contains: q } }, { ip: { contains: q } }] } : {}),
  };
  const [logs, total, actions] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
  ]);
  const modLabel = Object.fromEntries(MODULE_OPTIONS);

  return (
    <>
      <PageHeader title="Audit Log" subtitle="Jejak seluruh aktivitas penting: siapa, apa, kapan, data sebelum & sesudah." actions={<PeriodFilter label={period.label} defaultKey="all" />} />
      <Card>
        <FilterBar sp={sp} placeholder="Cari aktor / record ID / IP...">
          {["period", "from", "to"].map((k) => sp1(sp, k) && <input key={k} type="hidden" name={k} value={sp1(sp, k)} />)}
          <FilterSelect name="module" sp={sp} all="Semua modul" options={MODULE_OPTIONS} />
          <FilterSelect name="action" sp={sp} all="Semua aksi" options={actions.map((a) => [a.action, a.action])} />
        </FilterBar>
        <Table>
          <THead><tr><Th>Waktu</Th><Th>Aktor</Th><Th>Aksi</Th><Th>Modul</Th><Th>Record</Th><Th>IP</Th><Th className="text-right">Data</Th></tr></THead>
          <tbody>
            {logs.length === 0 && <EmptyRow colSpan={7} text="Tidak ada aktivitas." />}
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50/60">
                <Td className="whitespace-nowrap text-xs">{fmtDateTime(l.createdAt)}</Td>
                <Td className="font-medium">{l.actorName}</Td>
                <Td><Badge tone={/REJECT|DELETE|REVERS|REFUND|DEACTIV|CANCEL/.test(l.action) ? "red" : /APPROV|VERIF|PAID|CREDIT|LOGIN/.test(l.action) ? "green" : "blue"}>{l.action}</Badge></Td>
                <Td className="text-xs">{modLabel[l.module] ?? l.module}</Td>
                <Td className="font-mono text-xs">{l.recordId ?? "-"}</Td>
                <Td className="font-mono text-xs">{l.ip ?? "-"}</Td>
                <Td className="text-right"><AuditDetail title={`${l.action} · ${l.module} #${l.recordId ?? "-"}`} before={l.before} after={l.after} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pagination sp={sp} total={total} basePath="/admin/audit" />
      </Card>
    </>
  );
}
