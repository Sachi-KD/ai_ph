import Link from "next/link";
import type { AuditPage } from "@/modules/audit/service";

const ACTIONS: Record<string, string> = {
  LOGIN: "Signed in",
  LOGIN_FAILED: "Failed sign-in",
  LOGIN_REFUSED_INACTIVE: "Sign-in refused: inactive account",
  ACCOUNT_LOCKED: "Account locked",
  LOGOUT: "Signed out",
  PASSWORD_CHANGED: "Changed password",
  ACCESS_DENIED: "Access denied",
};

const time = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  dateStyle: "medium",
  timeStyle: "medium",
});

export function AuditTable({ data, showPharmacy }: { data: AuditPage; showPharmacy?: boolean }) {
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              {["Time", "User", ...(showPharmacy ? ["Pharmacy"] : []), "Action", "Details"].map((h) => (
                <th key={h} scope="col" className="px-4 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.items.map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-2 whitespace-nowrap">{time.format(row.createdAt)}</td>
                <td className="px-4 py-2">{row.user?.name ?? "Unknown"}</td>
                {showPharmacy && <td className="px-4 py-2">{row.pharmacy?.name ?? "–"}</td>}
                <td className="px-4 py-2">{ACTIONS[row.action] ?? row.action}</td>
                <td className="px-4 py-2 break-all text-slate-600">{details(row.oldValue, row.newValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <p className="p-4 text-slate-600">No entries on this page.</p>}
      </div>
      <div className="mt-4 flex items-center gap-4 text-sm">
        {data.page > 1 && <Link className="text-navy underline" href={`?page=${data.page - 1}`}>Newer</Link>}
        <span>Page {data.page} of {pages}</span>
        {data.page < pages && <Link className="text-navy underline" href={`?page=${data.page + 1}`}>Older</Link>}
      </div>
    </>
  );
}

function details(before: unknown, after: unknown) {
  const list = (value: unknown) =>
    Object.entries((value ?? {}) as Record<string, unknown>)
      .map(([key, v]) => `${key}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
      .join(", ");
  return [before && `Before – ${list(before)}`, after && list(after)].filter(Boolean).join(". After – ");
}
