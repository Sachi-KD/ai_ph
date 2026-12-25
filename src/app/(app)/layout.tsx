import Link from "next/link";
import { Menu } from "@/components/menu";
import { SignOut } from "@/components/sign-out";
import { requireUser } from "@/lib/page";
import { can, ROLE_LABELS, type Permission } from "@/lib/permissions";

/** Add a line here when a screen is built. */
const SCREENS: { href: string; label: string; permission?: Permission }[] = [
  { href: "/", label: "Home" },
  { href: "/audit", label: "Audit log", permission: "audit.view" },
  { href: "/admin/audit", label: "Audit log", permission: "audit.viewAll" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const items = SCREENS.filter((s) => !s.permission || can(user.role, s.permission)).map(
    ({ href, label }) => ({ href, label }),
  );
  const place = [user.pharmacy?.name, user.branch?.name].filter(Boolean).join(" · ");

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="bg-navy p-4 text-white">
        <p className="mb-3 px-3 text-lg font-semibold md:mb-6">MediChainAI</p>
        <Menu items={items} />
      </aside>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-6 py-3">
          <p className="text-sm text-slate-600">{place || "All pharmacies"}</p>
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-sm">
              <span className="font-medium">{user.name}</span>{" "}
              <span className="text-slate-600">({ROLE_LABELS[user.role]})</span>
            </p>
            <Link href="/change-password" className="text-sm text-navy underline">
              Change password
            </Link>
            <SignOut />
          </div>
        </header>
        <main className="p-6">{children}</main>
      </div>
    </div>
  );
}
