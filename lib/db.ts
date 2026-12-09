import { PrismaClient, type Prisma } from "@prisma/client";

const g = globalThis as unknown as { __prisma?: PrismaClient };
export const prisma = g.__prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.__prisma = prisma;

/** Klien transaksi; PrismaClient biasa juga kompatibel. */
export type Tx = Prisma.TransactionClient;
