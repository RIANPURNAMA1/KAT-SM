// Hasil standar server action untuk form (dipakai useActionState).
export type ActionState = { ok?: boolean; error?: string; message?: string } | null;

export function fail(e: unknown): ActionState {
  const msg = e instanceof Error ? e.message : "Terjadi kesalahan.";
  if (!(e instanceof Error) || e.name !== "AuthError") console.error(e);
  return { ok: false, error: msg };
}
