"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { loginAction } from "./actions";
import { Field, Input } from "@/components/ui";
import { SubmitButton } from "@/components/forms";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(loginAction, null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok && state.redirect) router.replace(state.redirect);
  }, [state, router]);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</div>}
      <input type="hidden" name="next" value={next} />
      <Field label="Email"><Input name="email" type="email" autoComplete="username" required autoFocus /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      <div className="flex justify-end">
        <Link href="/lupa-password" className="text-xs font-medium text-brand-600 hover:underline">Lupa password?</Link>
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Masuk...">Masuk</SubmitButton>
    </form>
  );
}
