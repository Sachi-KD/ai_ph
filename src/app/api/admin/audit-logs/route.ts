import { platformRoute } from "@/lib/route";
import { auditQuery, listAllAudit } from "@/modules/audit/service";

export const GET = platformRoute("audit.viewAll", { query: auditQuery }, (_ctx, { query }) =>
  listAllAudit(query.page),
);
