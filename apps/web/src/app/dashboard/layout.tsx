import { DashboardNav } from "@/components/dashboard/nav";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { requireRole } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Role checks for each area happen in the pages; this only keeps customers out.
  const user = await requireRole(["seller", "admin", "pharmacist"], "/dashboard");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b bg-background">
        <div className="flex h-16 items-center gap-4 px-4">
          <Logo />
          <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground text-xs capitalize">
            {user.role}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="border-b p-3 md:w-60 md:border-r md:border-b-0">
          <DashboardNav role={user.role} />
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
