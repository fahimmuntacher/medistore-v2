"use client";

import type { AppRole } from "@medistore/auth/roles";
import { DASHBOARD_HOME } from "@medistore/auth/roles";
import { Button } from "@medistore/ui/components/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@medistore/ui/components/sheet";
import { cn } from "@medistore/ui/lib/utils";
import {
  ArrowLeft,
  ChartColumn,
  FileCheck,
  LayoutDashboard,
  LayoutGrid,
  type LucideIcon,
  MapPin,
  Menu,
  Package,
  PanelsTopLeft,
  Receipt,
  Settings,
  Store,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/logo";

/** Which part of the app the shell is showing: a staff dashboard, or a customer's account. */
export type DashboardArea = Exclude<AppRole, "customer"> | "account";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Overview pages are prefixes of every other page in their area: match them exactly. */
  exact?: boolean;
}

interface NavGroup {
  title?: string;
  items: NavItem[];
}

const NAV: Record<DashboardArea, NavGroup[]> = {
  account: [
    {
      items: [
        { label: "Overview", href: "/account", icon: LayoutDashboard, exact: true },
        { label: "Orders", href: "/account/orders", icon: Receipt },
        { label: "Prescriptions", href: "/account/prescriptions", icon: FileCheck },
        { label: "Addresses", href: "/account/addresses", icon: MapPin },
      ],
    },
  ],
  pharmacist: [
    {
      items: [{ label: "Prescriptions", href: "/dashboard/prescriptions", icon: FileCheck }],
    },
  ],
  seller: [
    {
      items: [
        { label: "Overview", href: "/dashboard/seller", icon: ChartColumn, exact: true },
        { label: "Orders", href: "/dashboard/seller/orders", icon: Receipt },
        { label: "My products", href: "/dashboard/seller/products", icon: Package },
      ],
    },
  ],
  admin: [
    {
      items: [
        { label: "Overview", href: "/dashboard/admin", icon: ChartColumn, exact: true },
        { label: "Orders", href: "/dashboard/admin/orders", icon: Receipt },
        { label: "Prescriptions", href: "/dashboard/prescriptions", icon: FileCheck },
      ],
    },
    {
      title: "Catalog",
      items: [
        { label: "Products", href: "/dashboard/admin/products", icon: Package },
        { label: "Categories", href: "/dashboard/admin/categories", icon: LayoutGrid },
      ],
    },
    {
      title: "People",
      items: [
        { label: "Users", href: "/dashboard/admin/users", icon: Users },
        { label: "Seller applications", href: "/dashboard/admin/sellers", icon: Store },
      ],
    },
    {
      title: "Site",
      items: [
        { label: "Menus", href: "/dashboard/admin/menus", icon: PanelsTopLeft },
        { label: "Settings", href: "/dashboard/admin/settings", icon: Settings },
      ],
    },
  ],
};

const AREA_LABELS: Record<DashboardArea, string> = {
  account: "My account",
  pharmacist: "Pharmacist",
  seller: "Seller",
  admin: "Admin",
};

/** Which area this is, for the top bar. */
export function AreaLabel({ area, className }: { area: DashboardArea; className?: string }) {
  return <p className={cn("font-medium text-sm", className)}>{AREA_LABELS[area]}</p>;
}

export function DashboardNav({
  area,
  role,
  onNavigate,
}: {
  area: DashboardArea;
  role: AppRole;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  // Staff can open their own account pages too; give each side a way to the other.
  const crossLink: NavItem | null =
    area === "account"
      ? role === "customer"
        ? null
        : { label: "My dashboard", href: DASHBOARD_HOME[role], icon: ChartColumn }
      : { label: "My account", href: "/account", icon: UserRound };

  return (
    <nav className="space-y-6" aria-label="Dashboard">
      {NAV[area].map((group) => (
        <div key={group.title ?? "main"} className="space-y-1">
          {group.title ? (
            <p className="px-3 pb-1 text-sidebar-foreground/70 text-xs">{group.title}</p>
          ) : null}
          {group.items.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} />
          ))}
        </div>
      ))}
      <div className="space-y-1 border-sidebar-border border-t pt-4">
        {crossLink ? (
          <NavLink item={crossLink} pathname={pathname} onNavigate={onNavigate} />
        ) : null}
        <NavLink
          item={{ label: "Back to store", href: "/shop", icon: ArrowLeft }}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      </div>
    </nav>
  );
}

function NavLink({
  item,
  pathname,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
}) {
  const { label, href, icon: Icon, exact } = item;
  const active = pathname === href || (!exact && pathname.startsWith(`${href}/`));
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 font-medium text-sm transition-colors focus-visible:outline-2 focus-visible:outline-sidebar-ring",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {label}
    </Link>
  );
}

/** The sidebar in a sheet, for small screens. */
export function MobileDashboardNav({ area, role }: { area: DashboardArea; role: AppRole }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-72 overflow-y-auto border-sidebar-border bg-sidebar p-4 text-sidebar-accent-foreground"
      >
        <SheetTitle className="sr-only">{AREA_LABELS[area]} menu</SheetTitle>
        <Logo className="mb-6" inverted />
        <DashboardNav area={area} role={role} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
