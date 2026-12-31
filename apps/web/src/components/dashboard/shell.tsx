import type { AppRole } from "@medistore/auth/roles";
import { CartButton } from "@/components/cart/cart-button";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { AreaBadge, type DashboardArea, DashboardNav, MobileDashboardNav } from "./nav";

/**
 * The one dashboard layout every role shares: a sidebar (a sheet on small
 * screens), a slim top bar and a padded content column.
 */
export function DashboardShell({
  area,
  role,
  children,
}: {
  area: DashboardArea;
  role: AppRole;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh bg-muted/40">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-sidebar md:flex">
        <div className="flex h-16 items-center border-b px-5">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-3 px-3">
            <AreaBadge area={area} />
          </p>
          <DashboardNav area={area} role={role} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur md:px-8">
          <MobileDashboardNav area={area} role={role} />
          <Logo className="md:hidden" />
          <div className="ml-auto flex items-center gap-1">
            {area === "account" ? <CartButton /> : null}
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
