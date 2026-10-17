import type { Metadata } from "next";
import { UsersTable } from "@/components/admin/users-table";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage() {
  const admin = await requireRole(["admin"], "/dashboard/admin/users");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Users</h1>
        <p className="text-muted-foreground text-sm">
          Banning signs a user out everywhere. To make someone a seller, approve their application
          under Seller applications.
        </p>
      </div>
      <UsersTable currentUserId={admin.id} />
    </div>
  );
}
