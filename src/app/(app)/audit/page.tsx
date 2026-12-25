import type { Metadata } from "next";
import { AuditTable } from "@/components/audit-table";
import { tenantContext } from "@/lib/context";
import { requireUser } from "@/lib/page";
import { auditQuery, listAudit } from "@/modules/audit/service";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditLogPage({ searchParams }: PageProps<"/audit">) {
  const user = await requireUser("audit.view");
  const { page } = auditQuery.catch({ page: 1 }).parse(await searchParams);
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Audit log</h1>
      <AuditTable data={await listAudit(tenantContext({ user, ip: null }), page)} />
    </>
  );
}
