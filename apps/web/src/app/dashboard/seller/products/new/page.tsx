import type { Metadata } from "next";
import { ProductForm } from "@/components/seller/product-form";
import { getCategories } from "@/lib/catalog";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireRole(["seller"], "/dashboard/seller/products/new");
  const categories = await getCategories();
  return (
    <div className="space-y-6">
      <h1 className="font-semibold text-2xl">New product</h1>
      <ProductForm categories={categories} />
    </div>
  );
}
