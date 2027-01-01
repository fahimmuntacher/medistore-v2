import type { Metadata } from "next";
import { AdminProductsBrowser } from "@/components/admin/admin-products-browser";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  await requireRole(["admin"], "/dashboard/admin/products");
  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Every medicine in the catalog, including inactive and out-of-stock items."
      />
      <AdminProductsBrowser />
    </div>
  );
}
