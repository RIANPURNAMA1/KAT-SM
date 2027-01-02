import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import { resetPasswordAction } from "../../login/actions";

export const metadata = { title: "Reset Password" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <AuthShell title="Buat password baru" subtitle="Buat password baru untuk akun Anda. Minimal 8 karakter.">
      <ActionForm action={resetPasswordAction} className="space-y-4" resetOnSuccess>
        <input type="hidden" name="token" value={token} />
        <Field label="Password baru"><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <Field label="Ulangi password"><Input name="password2" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <SubmitButton className="w-full">Simpan password</SubmitButton>
        <Link href="/login" className="block text-center text-xs font-medium text-brand-600 hover:underline">Ke halaman login</Link>
      </ActionForm>
    </AuthShell>
  );
}
