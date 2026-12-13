import type { Metadata } from "next";
import { AdminProductsBrowser } from "@/components/admin/admin-products-browser";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  await requireRole(["admin"], "/dashboard/admin/products");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Products</h1>
        <p className="text-muted-foreground text-sm">
          Browse the full catalog, including inactive and low-stock medicines. Server-side
          pagination keeps pages fast as the catalog grows.
        </p>
      </div>
      <AdminProductsBrowser />
    </div>
  );
}
