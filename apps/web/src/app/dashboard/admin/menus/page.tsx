import type { Metadata } from "next";
import { MenusManager } from "@/components/admin/menus-manager";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Menus" };

export default async function AdminMenusPage() {
  await requireRole(["admin"], "/dashboard/admin/menus");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Menus</h1>
        <p className="text-muted-foreground text-sm">
          Links in the site header and footer. Limit a link to certain roles to hide it from
          everyone else.
        </p>
      </div>
      <MenusManager />
    </div>
  );
}
