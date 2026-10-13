import type { Metadata } from "next";
import { CategoriesManager } from "@/components/admin/categories-manager";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Categories" };

export default async function AdminCategoriesPage() {
  await requireRole(["admin"], "/dashboard/admin/categories");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Categories</h1>
        <p className="text-muted-foreground text-sm">
          Two levels: top-level categories and subcategories.
        </p>
      </div>
      <CategoriesManager />
    </div>
  );
}
