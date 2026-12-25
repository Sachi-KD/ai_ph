"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Menu({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map(({ href, label }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className="rounded-md px-3 py-2 whitespace-nowrap text-slate-200 hover:bg-navy-light aria-[current=page]:bg-navy-light aria-[current=page]:font-medium aria-[current=page]:text-white"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
