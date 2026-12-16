import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { Pool } from "pg";
import { env } from "@/lib/env";

const connectionString = env.DATABASE_URL ?? "postgresql://127.0.0.1:5432/paclips";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
};

/**
 * Serverless-safe pg.Pool singleton (reused across warm Vercel invocations in production too).
 * Prevents hitting Supabase pooler max_clients limits during parallel queries (e.g. /admin).
 */
const pool =
  globalForPrisma.pool ??
  new Pool({
    connectionString,
    max: process.env.VERCEL ? 2 : 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });

const adapter = new PrismaPg(pool);
export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

globalForPrisma.pool = pool;
globalForPrisma.prisma = prisma;
