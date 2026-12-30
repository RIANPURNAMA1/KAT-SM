import crypto from "node:crypto";

/** Sidik password di dalam sesi: begitu password diganti nilainya berubah, jadi semua sesi lama tidak berlaku lagi. */
export const versiSesi = (passwordHash: string | null) =>
  crypto.createHmac("sha256", process.env.AUTH_SECRET || "dev-insecure-secret-change-me").update(`sesi:${passwordHash ?? ""}`).digest("base64url").slice(0, 22);
