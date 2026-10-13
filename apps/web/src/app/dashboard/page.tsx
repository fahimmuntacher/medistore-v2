import { DASHBOARD_HOME } from "@medistore/auth/roles";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/session";

export default async function DashboardIndex() {
  const user = await requireRole("any", "/dashboard");
  redirect(DASHBOARD_HOME[user.role]);
}
