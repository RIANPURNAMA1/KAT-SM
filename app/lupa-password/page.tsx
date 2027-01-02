import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import { requestResetAction } from "../login/actions";

export const metadata = { title: "Lupa Password" };

export default function Page() {
  return (
    <AuthShell title="Lupa password" subtitle="Masukkan email yang terdaftar. Kami akan mengirim link untuk membuat password baru.">
      <ActionForm action={requestResetAction} className="space-y-4" resetOnSuccess>
        <Field label="Email"><Input name="email" type="email" autoComplete="email" placeholder="nama@email.com" required /></Field>
        <SubmitButton className="w-full">Kirim link reset</SubmitButton>
        <Link href="/login" className="block text-center text-xs font-medium text-brand-600 hover:underline">Kembali ke login</Link>
      </ActionForm>
    </AuthShell>
  );
}
