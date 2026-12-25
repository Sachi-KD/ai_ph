import type { TenantContext } from "@/lib/context";
import { notFound } from "@/lib/errors";

export async function getUser(ctx: TenantContext, id: string) {
  const user = await ctx.db.user.findUnique({
    where: { id },
    select: {
      id: true, name: true, email: true, phone: true, status: true,
      role: { select: { code: true } },
      branch: { select: { id: true, branchName: true } },
    },
  });
  if (!user) throw notFound();
  return user;
}
