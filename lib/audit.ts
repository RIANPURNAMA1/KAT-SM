import { prisma, type Tx } from "./db";
import { clientIp, type CurrentAdmin } from "./auth";

function clean(v: unknown) {
  if (v === undefined || v === null) return undefined;
  return JSON.parse(
    JSON.stringify(v, (k, val) => {
      if (k === "passwordHash" || k === "tokenHash") return "[redacted]";
      if (typeof val === "bigint") return val.toString();
      return val;
    }),
  );
}

export async function audit(
  actor: Pick<CurrentAdmin, "id" | "name"> | null,
  action: string,
  module: string,
  recordId: string | number | null,
  before?: unknown,
  after?: unknown,
  tx?: Tx,
) {
  let ip: string | null = null;
  try { ip = await clientIp(); } catch { /* di luar request */ }
  await (tx ?? prisma).auditLog.create({
    data: {
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? "SYSTEM",
      action,
      module,
      // Kolom VarChar(60): potong agar daftar panjang (mis. banyak key pengaturan) tidak menggagalkan penyimpanan.
      recordId: recordId === null ? null : String(recordId).slice(0, 60),
      before: clean(before),
      after: clean(after),
      ip,
    },
  });
}
