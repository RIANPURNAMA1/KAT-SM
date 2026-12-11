import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentAdmin } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { Avatar, Card, CardBody, CardHeader, DescList, Field, Input, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { changeEmail, changePassword, updateProfile } from "./actions";

export const metadata = { title: "Profil Saya" };

export default async function ProfilePage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/login");
  const [user, logins] = await Promise.all([
    prisma.adminUser.findUniqueOrThrow({ where: { id: admin.id } }),
    prisma.loginLog.findMany({ where: { adminId: admin.id }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  return (
    <>
      <PageHeader title="Profil Saya" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Informasi akun" />
          <CardBody className="space-y-5">
            <div className="flex items-center gap-3">
              <Avatar name={user.name} className="h-12 w-12 text-base" />
              <div><p className="font-semibold text-slate-900">{user.name}</p><p className="text-sm text-slate-500">{user.email}</p></div>
            </div>
            <DescList items={[["Role", admin.roleName], ["Login terakhir", fmtDateTime(user.lastLoginAt)], ["Dibuat", fmtDateTime(user.createdAt)]]} />
            <ActionForm action={updateProfile} className="space-y-3 border-t border-slate-100 pt-4">
              <Field label="Nama tampilan"><Input name="name" defaultValue={user.name} required /></Field>
              <SubmitButton size="sm">Simpan nama</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Ubah email akses" />
          <CardBody>
            <ActionForm action={changeEmail} resetOnSuccess className="space-y-3">
              <Field label="Email saat ini"><Input value={user.email} readOnly disabled /></Field>
              <Field label="Email baru" hint="Dipakai untuk login dan menerima email sistem."><Input type="email" name="email" required autoComplete="email" /></Field>
              <Field label="Password saat ini" hint="Konfirmasi demi keamanan."><Input type="password" name="current" required autoComplete="current-password" /></Field>
              <SubmitButton>Ubah email</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Ubah password" />
          <CardBody>
            <ActionForm action={changePassword} resetOnSuccess className="space-y-3">
              <Field label="Password saat ini"><Input type="password" name="current" required autoComplete="current-password" /></Field>
              <Field label="Password baru" hint="Minimal 8 karakter."><Input type="password" name="password" minLength={8} required autoComplete="new-password" /></Field>
              <Field label="Ulangi password baru"><Input type="password" name="password2" minLength={8} required autoComplete="new-password" /></Field>
              <SubmitButton>Ubah password</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Aktivitas login terakhir" />
          <ul className="divide-y divide-slate-100 p-2">
            {logins.map((l) => (
              <li key={l.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>{fmtDateTime(l.createdAt)} · <span className="font-mono text-xs text-slate-500">{l.ip ?? "-"}</span></span>
                <span className={l.success ? "text-emerald-600" : "text-rose-600"}>{l.success ? "Berhasil" : "Gagal"}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
