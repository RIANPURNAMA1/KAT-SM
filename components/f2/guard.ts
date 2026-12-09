import { can, getCurrentAdmin } from "@/lib/auth";
import type { Action, ModuleKey } from "@/lib/permissions";

/** Guard untuk route handler (ekspor). Mengembalikan admin, atau Response 401/403. */
export async function routeGuard(m: ModuleKey, a: Action) {
  const admin = await getCurrentAdmin();
  if (!admin) return { admin: null, res: new Response("Unauthorized", { status: 401 }) } as const;
  if (!can(admin, m, a)) return { admin: null, res: new Response("Forbidden", { status: 403 }) } as const;
  return { admin, res: null } as const;
}
