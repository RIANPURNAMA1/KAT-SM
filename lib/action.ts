// Hasil standar server action untuk form (dipakai useActionState).
// `redirectTo` dari server menimpa redirectTo milik form (mis. ke halaman data yang baru dibuat).
export type ActionState = { ok?: boolean; error?: string; message?: string; redirectTo?: string } | null;

export function fail(e: unknown): ActionState {
  const msg = e instanceof Error ? e.message : "Terjadi kesalahan.";
  if (!(e instanceof Error) || e.name !== "AuthError") console.error(e);
  return { ok: false, error: msg };
}
