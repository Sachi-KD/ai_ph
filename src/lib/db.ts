import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForDb = globalThis as unknown as { db?: PrismaClient };

/** Not limited to one pharmacy. Tenant code must use `ctx.db` instead. */
export const db =
  globalForDb.db ??
  new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// Next.js reloads modules in development; reuse one connection pool.
if (process.env.NODE_ENV !== "production") globalForDb.db = db;
