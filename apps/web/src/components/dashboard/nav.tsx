"use client";

import type { AppRole } from "@medistore/auth/roles";
import { cn } from "@medistore/ui/lib/utils";
import {
  Boxes,
  ChartColumn,
  FileCheck,
  LayoutGrid,
  type LucideIcon,
  Menu,
  Package,
  Receipt,
  Settings,
  Store,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

const NAV: Record<AppRole, NavItem[]> = {
  customer: [],
  pharmacist: [{ label: "Prescriptions", href: "/dashboard/prescriptions", icon: FileCheck }],
  seller: [
    { label: "Overview", href: "/dashboard/seller", icon: ChartColumn },
    { label: "Orders", href: "/dashboard/seller/orders", icon: Receipt },
    { label: "My products", href: "/dashboard/seller/products", icon: Package },
  ],
  admin: [
    { label: "Overview", href: "/dashboard/admin", icon: ChartColumn },
    { label: "Orders", href: "/dashboard/admin/orders", icon: Receipt },
    { label: "Prescriptions", href: "/dashboard/prescriptions", icon: FileCheck },
    { label: "Products", href: "/dashboard/admin/products", icon: Package },
    { label: "Users", href: "/dashboard/admin/users", icon: Users },
    { label: "Seller applications", href: "/dashboard/admin/sellers", icon: Store },
    { label: "Categories", href: "/dashboard/admin/categories", icon: LayoutGrid },
    { label: "Menus", href: "/dashboard/admin/menus", icon: Menu },
    { label: "Settings", href: "/dashboard/admin/settings", icon: Settings },
  ],
};

export function DashboardNav({ role }: { role: AppRole }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label="Dashboard">
      {NAV[role].map(({ label, href, icon: Icon }) => {
        // Overview pages are prefixes of every other page in their area: match them exactly.
        const exact = href === "/dashboard/admin" || href === "/dashboard/seller";
        const active = pathname === href || (!exact && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 font-medium text-sm transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
      <Link
        href="/shop"
        className="flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-muted-foreground text-sm hover:bg-muted hover:text-foreground md:mt-4"
      >
        <Boxes className="size-4" aria-hidden /> View store
      </Link>
    </nav>
  );
}
