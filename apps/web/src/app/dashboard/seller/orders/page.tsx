import type { Metadata } from "next";
import { SellerOrders } from "@/components/seller/seller-orders";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Orders" };

export default async function SellerOrdersPage() {
  await requireRole(["seller"], "/dashboard/seller/orders");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Orders</h1>
        <p className="text-muted-foreground text-sm">
          Orders with your products. Move each item along as you pack, ship and deliver it.
        </p>
      </div>
      <SellerOrders />
    </div>
  );
}
