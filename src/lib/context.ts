import { AppError, notFound } from "./errors";
import type { SessionUser } from "./session";
import { tenantDb, type TenantDb } from "./tenant-db";

export type UserContext = { user: SessionUser; ip: string | null };

export type TenantContext = UserContext & {
  pharmacyId: string;
  /** null for the Owner, who covers every branch. */
  branchId: string | null;
  db: TenantDb;
};

export function tenantContext(base: UserContext): TenantContext {
  const { pharmacy, branch } = base.user;
  if (!pharmacy) throw notFound();
  return { ...base, pharmacyId: pharmacy.id, branchId: branch?.id ?? null, db: tenantDb(pharmacy.id) };
}

/**
 * The branch a change applies to. Staff always act in their own branch;
 * the Owner must name one of the pharmacy's branches.
 */
export async function branchForChange(ctx: TenantContext, requested?: string): Promise<string> {
  if (ctx.branchId) {
    if (requested && requested !== ctx.branchId) {
      throw new AppError(403, "OTHER_BRANCH", "You can only make changes in your own branch.");
    }
    return ctx.branchId;
  }
  if (!requested) throw new AppError(422, "BRANCH_REQUIRED", "Choose a branch.");
  const branch = await ctx.db.pharmacyBranch.findFirst({
    where: { id: requested, status: "ACTIVE" },
    select: { id: true },
  });
  if (!branch) throw notFound();
  return branch.id;
}
