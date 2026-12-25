import type { Metadata } from "next";
import { AuditTable } from "@/components/audit-table";
import { requireUser } from "@/lib/page";
import { auditQuery, listAllAudit } from "@/modules/audit/service";

export const metadata: Metadata = { title: "Audit log" };

export default async function AdminAuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireUser("audit.viewAll");
  const { page } = auditQuery.catch({ page: 1 }).parse(await searchParams);
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Audit log: all pharmacies</h1>
      <AuditTable data={await listAllAudit(page)} showPharmacy />
    </>
  );
}
