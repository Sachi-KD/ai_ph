import { z } from "zod";
import { tenantRoute } from "@/lib/route";
import { getUser } from "@/modules/users/service";

export const GET = tenantRoute("users.manage", { params: z.object({ id: z.uuid() }) }, (ctx, { params }) =>
  getUser(ctx, params.id),
);
