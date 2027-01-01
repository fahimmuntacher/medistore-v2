import { Button } from "@medistore/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@medistore/ui/components/empty";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@medistore/ui/components/sheet";
import { SearchX, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { createSerializer, type SearchParams } from "nuqs/server";
import { ProductGrid } from "@/components/product-card";
import { ShopFilters } from "@/components/shop/filters";
import { PageLinks } from "@/components/shop/page-links";
import { SortSelect } from "@/components/shop/sort-select";
import { categoryTree, getCategories, listProducts } from "@/lib/catalog";
import { shopSearchParams, shopSearchParamsCache } from "@/lib/search-params";

const PAGE_SIZE = 24;
const serialize = createSerializer(shopSearchParams);

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const { q } = shopSearchParamsCache.parse(await searchParams);
  return { title: q ? `Results for “${q}”` : "Shop all medicines" };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = shopSearchParamsCache.parse(await searchParams);
  const [categories, result] = await Promise.all([
    getCategories(),
    listProducts(
      {
        q: params.q || undefined,
        category: params.category ?? undefined,
        minPrice: params.minPrice === null ? undefined : params.minPrice * 100,
        maxPrice: params.maxPrice === null ? undefined : params.maxPrice * 100,
        rx: params.rx === null ? undefined : String(params.rx),
        inStock: params.inStock ? "true" : undefined,
        form: params.form ?? undefined,
        sort: params.sort,
        page: Math.max(1, params.page),
        limit: PAGE_SIZE,
      },
      60,
    ),
  ]);
  const tree = categoryTree(categories);
  const activeCategory = categories.find((c) => c.slug === params.category);
  const title = params.q ? `Results for “${params.q}”` : (activeCategory?.name ?? "All medicines");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex gap-8">
        <aside className="hidden w-64 shrink-0 lg:block" aria-label="Filters">
          <ShopFilters categories={tree} />
        </aside>

        <section className="min-w-0 flex-1">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-semibold text-2xl tracking-tight">{title}</h1>
              <p className="text-muted-foreground text-sm">
                {result.total} {result.total === 1 ? "product" : "products"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="lg:hidden">
                    <SlidersHorizontal /> Filters
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Filters</SheetTitle>
                  </SheetHeader>
                  <div className="px-4 pb-6">
                    <ShopFilters categories={tree} />
                  </div>
                </SheetContent>
              </Sheet>
              <SortSelect />
            </div>
          </div>

          {result.items.length > 0 ? (
            <>
              <ProductGrid products={result.items} />
              <PageLinks
                page={result.page}
                totalPages={result.totalPages}
                href={(page) => `/shop${serialize({ ...params, page: page === 1 ? null : page })}`}
              />
            </>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchX />
                </EmptyMedia>
                <EmptyTitle>No products found</EmptyTitle>
                <EmptyDescription>Try a different search or remove some filters.</EmptyDescription>
              </EmptyHeader>
              <Button variant="outline" asChild>
                <Link href="/shop">Clear search</Link>
              </Button>
            </Empty>
          )}
        </section>
      </div>
    </div>
  );
}
