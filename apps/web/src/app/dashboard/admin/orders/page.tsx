import type { Metadata } from "next";
import { AdminOrders } from "@/components/admin/admin-orders";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Orders" };

export default async function AdminOrdersPage() {
  await requireRole(["admin"], "/dashboard/admin/orders");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Orders</h1>
        <p className="text-muted-foreground text-sm">Every order on MediStore, newest first.</p>
      </div>
      <AdminOrders />
    </div>
  );
}
