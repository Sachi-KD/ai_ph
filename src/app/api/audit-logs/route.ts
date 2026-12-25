import { tenantRoute } from "@/lib/route";
import { auditQuery, listAudit } from "@/modules/audit/service";

export const GET = tenantRoute("audit.view", { query: auditQuery }, (ctx, { query }) =>
  listAudit(ctx, query.page),
);
