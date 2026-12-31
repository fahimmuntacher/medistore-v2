import { DashboardShell } from "@/components/dashboard/shell";
import { getSessionUser } from "@/lib/session";

// Each page checks the session itself, so it can send visitors back to the right place.
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <DashboardShell area="account" role={user?.role ?? "customer"}>
      {children}
    </DashboardShell>
  );
}
