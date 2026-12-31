import { DashboardShell } from "@/components/dashboard/shell";
import { requireRole } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Role checks for each area happen in the pages; this only keeps customers out.
  const user = await requireRole(["seller", "admin", "pharmacist"], "/dashboard");
  const area = user.role === "customer" ? "pharmacist" : user.role;
  return (
    <DashboardShell area={area} role={user.role}>
      {children}
    </DashboardShell>
  );
}
