import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/seller/product-form";
import { userApi } from "@/lib/api-server";
import { getCategories } from "@/lib/catalog";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole(["seller"], `/dashboard/seller/products/${id}`);
  const api = await userApi();
  const [{ data: product }, categories] = await Promise.all([
    api.GET("/api/v1/seller/products/{id}", { params: { path: { id } } }),
    getCategories(),
  ]);
  if (!product) notFound();

  return (
    <div className="space-y-6">
      <h1 className="font-semibold text-2xl">Edit {product.name}</h1>
      <ProductForm product={product} categories={categories} />
    </div>
  );
}
