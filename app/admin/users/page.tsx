import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Lock } from "lucide-react";
import { prisma } from "@/lib/db";
import { can, requirePage } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { ACTION_LABELS, ACTIONS, MODULES, SENSITIVE_MODULES, SUPER_ADMIN_ROLE, type ModuleKey } from "@/lib/permissions";
import { Alert, Avatar, Badge, Card, CardHeader, EmptyRow, PageHeader, THead, Table, Td, Th } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { FilterBar, FilterSelect, Pagination, Tabs, pageOf, sp1, type SP } from "@/components/list";
import { cn } from "@/lib/utils";
import { deleteRole, savePermissions, toggleAdmin } from "./actions";
import { AdminModal, ResetLinkModal, RoleModal } from "./Modals";

export const metadata = { title: "Admin & Role" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const admin = await requirePage("user");
  const sp = await searchParams;
  const tab = (["admins", "roles", "logins"] as const).find((t) => t === sp1(sp, "tab")) ?? "admins";
  const roles = await prisma.role.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { admins: true, permissions: true } } } });

  return (
    <>
      <PageHeader
        title="Admin & Role"
        subtitle="Manajemen akun admin, role-based access control, dan log login."
        actions={
          tab === "admins" && can(admin, "user", "create") ? <AdminModal roles={roles.map((r) => ({ id: r.id, name: r.name }))} />
          : tab === "roles" && admin.isSuper ? <RoleModal /> : null
        }
      />
      <Card>
        <Tabs active={tab} items={[
          { key: "admins", label: "Admin", href: "/admin/users" },
          { key: "roles", label: "Role & Permission", href: "/admin/users?tab=roles" },
          { key: "logins", label: "Log Login", href: "/admin/users?tab=logins" },
        ]} />
        {tab === "admins" && <AdminsTab adminId={admin.id} canUpdate={can(admin, "user", "update")} roles={roles} />}
        {tab === "roles" && <RolesTab sp={sp} roles={roles} isSuper={admin.isSuper} canDelete={can(admin, "user", "delete")} />}
        {tab === "logins" && <LoginsTab sp={sp} />}
      </Card>
    </>
  );
}

type RoleRow = { id: number; name: string; description: string | null; isSystem: boolean; _count: { admins: number; permissions: number } };

async function AdminsTab({ adminId, canUpdate, roles }: { adminId: number; canUpdate: boolean; roles: RoleRow[] }) {
  const admins = await prisma.adminUser.findMany({ include: { role: true }, orderBy: [{ isActive: "desc" }, { name: "asc" }] });
  return (
    <Table>
      <THead><tr><Th>Admin</Th><Th>Role</Th><Th>Status</Th><Th>Login terakhir</Th><Th className="text-right">Aksi</Th></tr></THead>
      <tbody>
        {admins.map((a) => (
          <tr key={a.id} className="hover:bg-slate-50/60">
            <Td>
              <div className="flex items-center gap-3">
                <Avatar name={a.name} />
                <div>
                  <p className="font-semibold text-slate-900">{a.name} {a.id === adminId && <span className="text-xs font-normal text-slate-400">(Anda)</span>}</p>
                  <p className="text-xs text-slate-500">{a.email}</p>
                </div>
              </div>
            </Td>
            <Td><Badge tone={a.role.name === SUPER_ADMIN_ROLE ? "violet" : "blue"}>{a.role.name}</Badge></Td>
            <Td>{a.isActive ? <Badge tone="green">Aktif</Badge> : <Badge tone="red">Nonaktif</Badge>}</Td>
            <Td className="text-xs">{fmtDateTime(a.lastLoginAt)}</Td>
            <Td className="text-right">
              {canUpdate && (
                <div className="flex justify-end gap-1">
                  <AdminModal roles={roles.map((r) => ({ id: r.id, name: r.name }))} initial={{ id: a.id, name: a.name, email: a.email, roleId: a.roleId }} />
                  <ResetLinkModal id={a.id} email={a.email} />
                  {a.id !== adminId && (
                    <ActionButton action={toggleAdmin} fields={{ id: a.id }} variant={a.isActive ? "ghost" : "success"} label={a.isActive ? "Nonaktifkan" : "Aktifkan"} confirm={a.isActive ? `Nonaktifkan akun ${a.name}?` : undefined} />
                  )}
                </div>
              )}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

async function RolesTab({ sp, roles, isSuper, canDelete }: { sp: SP; roles: RoleRow[]; isSuper: boolean; canDelete: boolean }) {
  const selected = roles.find((r) => String(r.id) === sp1(sp, "role")) ?? roles.find((r) => r.name !== SUPER_ADMIN_ROLE) ?? roles[0];
  const perms = selected ? await prisma.rolePermission.findMany({ where: { roleId: selected.id } }) : [];
  const has = new Set(perms.map((p) => `${p.module}:${p.action}`));
  const locked = !selected || selected.name === SUPER_ADMIN_ROLE || !isSuper;

  return (
    <div className="grid grid-cols-1 gap-0 xl:grid-cols-[300px_1fr]">
      <div className="border-b border-slate-100 p-4 xl:border-b-0 xl:border-r">
        <ul className="space-y-1">
          {roles.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/users?tab=roles&role=${r.id}`} className={cn("block rounded-md px-3 py-2.5 transition", selected?.id === r.id ? "bg-brand-50 ring-1 ring-brand-100" : "hover:bg-slate-50")}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{r.name}</span>
                  {r.name === SUPER_ADMIN_ROLE && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                </div>
                <p className="text-xs text-slate-500">{r._count.admins} admin · {r.name === SUPER_ADMIN_ROLE ? "akses penuh" : `${r._count.permissions} izin`}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {selected && (
        <div className="min-w-0">
          <CardHeader
            title={`Permission: ${selected.name}`}
            subtitle={selected.description ?? undefined}
            action={isSuper && selected.name !== SUPER_ADMIN_ROLE && (
              <div className="flex gap-1">
                <RoleModal initial={{ id: selected.id, name: selected.name, description: selected.description }} />
                {canDelete && !selected.isSystem && <ActionButton action={deleteRole} fields={{ id: selected.id }} label="Hapus" variant="ghost" confirm={`Hapus role ${selected.name}?`} />}
              </div>
            )}
          />
          <div className="px-5 pt-3">
            {selected.name === SUPER_ADMIN_ROLE
              ? <Alert>Role Super Admin dikunci dan selalu memiliki akses penuh ke seluruh modul.</Alert>
              : !isSuper ? <Alert tone="amber">Hanya Super Admin yang dapat mengubah permission role.</Alert>
              : <Alert tone="amber">Modul bertanda <b>Sensitif</b> (transaksi, pembayaran, komisi, saldo) sebaiknya hanya diberikan ke role yang benar-benar membutuhkan. Izin aksi apa pun otomatis menyertakan izin Lihat.</Alert>}
          </div>
          <ActionForm action={savePermissions} className="pb-4">
            <input type="hidden" name="roleId" value={selected.id} />
            <Table className="mt-3">
              <THead>
                <tr><Th>Modul</Th>{ACTIONS.map((a) => <Th key={a} className="text-center">{ACTION_LABELS[a]}</Th>)}</tr>
              </THead>
              <tbody>
                {(Object.keys(MODULES) as ModuleKey[]).map((m) => {
                  const sensitive = SENSITIVE_MODULES.includes(m);
                  return (
                    <tr key={m} className={sensitive ? "bg-amber-50/40" : ""}>
                      <Td className="whitespace-nowrap font-medium">{MODULES[m]} {sensitive && <Badge tone="amber" className="ml-1">Sensitif</Badge>}</Td>
                      {ACTIONS.map((a) => (
                        <Td key={a} className="text-center">
                          <input
                            type="checkbox"
                            name={`perm:${m}:${a}`}
                            defaultChecked={selected.name === SUPER_ADMIN_ROLE || has.has(`${m}:${a}`)}
                            disabled={locked}
                            className="h-4 w-4 rounded border-slate-300 text-brand-500 accent-brand-500"
                          />
                        </Td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            {!locked && <div className="flex justify-end px-5 pt-4"><SubmitButton>Simpan permission</SubmitButton></div>}
          </ActionForm>
        </div>
      )}
    </div>
  );
}

async function LoginsTab({ sp }: { sp: SP }) {
  const { skip, take } = pageOf(sp);
  const q = sp1(sp, "q");
  const result = sp1(sp, "result");
  const where: Prisma.LoginLogWhereInput = {
    ...(q ? { OR: [{ email: { contains: q } }, { ip: { contains: q } }] } : {}),
    ...(result === "success" ? { success: true } : result === "fail" ? { success: false } : {}),
  };
  const [logs, total] = await Promise.all([
    prisma.loginLog.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.loginLog.count({ where }),
  ]);
  const REASON: Record<string, string> = { UNKNOWN_EMAIL: "Email tidak terdaftar", BAD_PASSWORD: "Password salah", INACTIVE: "Akun nonaktif", RATE_LIMITED: "Diblokir sementara (terlalu banyak gagal)" };
  return (
    <>
      <FilterBar sp={sp} placeholder="Cari email / IP...">
        <input type="hidden" name="tab" value="logins" />
        <FilterSelect name="result" sp={sp} all="Semua hasil" options={[["success", "Berhasil"], ["fail", "Gagal"]]} />
      </FilterBar>
      <Table>
        <THead><tr><Th>Waktu</Th><Th>Email</Th><Th>Hasil</Th><Th>Keterangan</Th><Th>IP</Th><Th>Perangkat</Th></tr></THead>
        <tbody>
          {logs.length === 0 && <EmptyRow colSpan={6} />}
          {logs.map((l) => (
            <tr key={l.id}>
              <Td className="whitespace-nowrap text-xs">{fmtDateTime(l.createdAt)}</Td>
              <Td>{l.email}</Td>
              <Td>{l.success ? <Badge tone="green">Berhasil</Badge> : <Badge tone="red">Gagal</Badge>}</Td>
              <Td className="text-xs">{l.reason ? REASON[l.reason] ?? l.reason : "-"}</Td>
              <Td className="font-mono text-xs">{l.ip ?? "-"}</Td>
              <Td className="max-w-[260px] truncate text-xs text-slate-500" >{l.userAgent ?? "-"}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Pagination sp={sp} total={total} basePath="/admin/users" />
    </>
  );
}
