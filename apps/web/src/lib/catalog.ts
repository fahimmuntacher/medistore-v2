import "server-only";
import type { components, operations } from "@medistore/api-client";
import { publicApi } from "./api-server";

// Public catalog reads with ISR-style caching. Seller/admin mutations call
// `revalidateCatalog` (src/app/actions.ts) so changes show up right away.

const REVALIDATE_SECONDS = 300;

export type Category = components["schemas"]["CategoryDto_Output"];
export type ProductDetail = components["schemas"]["ProductDetailDto"];
export type ProductQuery = NonNullable<
  operations["ProductsController_list_v1"]["parameters"]["query"]
>;

export const catalogTags = {
  categories: "categories",
  products: "products",
};

export async function getCategories(): Promise<Category[]> {
  const { data } = await publicApi.GET("/api/v1/categories", {
    next: { revalidate: REVALIDATE_SECONDS, tags: [catalogTags.categories] },
  });
  return data?.items ?? [];
}

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  const { data, response } = await publicApi.GET("/api/v1/products/{slug}", {
    params: { path: { slug } },
    next: { revalidate: REVALIDATE_SECONDS, tags: [catalogTags.products] },
  });
  if (response.status === 404) return null;
  if (!data) throw new Error(`Failed to load product ${slug} (${response.status})`);
  return data;
}

export async function listProducts(query: ProductQuery, revalidate = REVALIDATE_SECONDS) {
  const { data, response } = await publicApi.GET("/api/v1/products", {
    params: { query },
    next: { revalidate, tags: [catalogTags.products] },
  });
  if (!data) throw new Error(`Failed to load products (${response.status})`);
  return data;
}

/** Top-level categories with their subcategories. */
export function categoryTree(categories: Category[]) {
  return categories
    .filter((c) => c.parentId === null)
    .map((parent) => ({
      ...parent,
      children: categories.filter((c) => c.parentId === parent.id),
    }));
}
