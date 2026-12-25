import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { TenantContext } from "@/lib/context";
import { db } from "@/lib/db";

type Actor = {
  user: { id: string; pharmacy: { id: string } | null } | null;
  ip: string | null;
};

type Entry = {
  action: string;
  entityType: string;
  entityId?: string;
  oldValue?: Prisma.InputJsonObject;
  newValue?: Prisma.InputJsonObject;
};

type AuditWriter = {
  auditLog: { create(args: { data: Prisma.AuditLogUncheckedCreateInput }): PromiseLike<unknown> };
};

/** Pass the transaction of the change being recorded. Never include passwords or tokens. */
export async function writeAudit(tx: AuditWriter, actor: Actor, entry: Entry) {
  await tx.auditLog.create({
    data: {
      ...entry,
      userId: actor.user?.id ?? null,
      pharmacyId: actor.user?.pharmacy?.id ?? null,
      ipAddress: actor.ip,
    },
  });
}

export const auditQuery = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});
const PAGE_SIZE = 50;

const listArgs = (page: number) => ({
  orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
  skip: (page - 1) * PAGE_SIZE,
  take: PAGE_SIZE,
  select: {
    id: true, createdAt: true, action: true, entityType: true, entityId: true,
    oldValue: true, newValue: true, ipAddress: true,
    user: { select: { name: true, email: true } },
    pharmacy: { select: { name: true } },
  },
});

export async function listAudit(ctx: TenantContext, page: number) {
  const [items, total] = await Promise.all([
    ctx.db.auditLog.findMany(listArgs(page)),
    ctx.db.auditLog.count(),
  ]);
  return { items, total, page, pageSize: PAGE_SIZE };
}

/** Every pharmacy. Super Admin only. */
export async function listAllAudit(page: number) {
  const [items, total] = await Promise.all([
    db.auditLog.findMany(listArgs(page)),
    db.auditLog.count(),
  ]);
  return { items, total, page, pageSize: PAGE_SIZE };
}

export type AuditPage = Awaited<ReturnType<typeof listAllAudit>>;
