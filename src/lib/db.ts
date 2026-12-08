import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";

/**
 * ONE Prisma client (and therefore ONE connection pool) per server process.
 *
 * It is cached on `globalThis` in every environment: in development so hot
 * reloads do not open a new pool per edit, and in production because Next.js
 * evaluates route modules independently — without the shared cache each call
 * would create its own pool and quickly exhaust PostgreSQL's connections
 * ("sorry, too many clients already").
 */
const globalForPrisma = globalThis as unknown as { __tpPrisma?: PrismaClient };

/** Max connections this process may hold (PostgreSQL's default limit is 100 in total). */
const POOL_MAX = Math.max(2, Number(process.env.DB_POOL_MAX ?? 10) || 10);

export function getDb(): PrismaClient {
  return (globalForPrisma.__tpPrisma ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: getEnv().DATABASE_URL, max: POOL_MAX }),
  }));
}
