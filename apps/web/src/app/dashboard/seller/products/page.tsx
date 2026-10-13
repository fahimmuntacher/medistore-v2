import type { Metadata } from "next";
import { SellerProductsTable } from "@/components/seller/products-table";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My products" };

export default async function SellerProductsPage() {
  await requireRole(["seller"], "/dashboard/seller/products");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">My products</h1>
        <p className="text-muted-foreground text-sm">
          Everything you list, including hidden products.
        </p>
      </div>
      <SellerProductsTable />
    </div>
  );
}
