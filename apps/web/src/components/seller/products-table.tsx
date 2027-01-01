"use client";

import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import { Input } from "@medistore/ui/components/input";
import { Skeleton } from "@medistore/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@medistore/ui/components/table";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pencil, Plus, Search } from "lucide-react";
import Link from "next/link";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { revalidateCatalog } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Price } from "@/components/price";
import { ProductImage } from "@/components/product-image";
import { api, apiErrorMessage } from "@/lib/api";

const PAGE_SIZE = 20;

export function SellerProductsTable() {
  const queryClient = useQueryClient();
  const [{ q, page }, setParams] = useQueryStates({
    q: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
  });
  const [search, setSearch] = useState(q);

  // Debounce typing into the URL (and the query key).
  useEffect(() => {
    const id = setTimeout(() => {
      if (search !== q) void setParams({ q: search || null, page: null });
    }, 300);
    return () => clearTimeout(id);
  }, [search, q, setParams]);

  const products = useQuery({
    queryKey: ["seller-products", { q, page }],
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/seller/products", {
        params: {
          query: { q: q || undefined, page, limit: PAGE_SIZE, sort: q ? "relevance" : "newest" },
        },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not load products"));
      return data;
    },
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error, response } = await api.DELETE("/api/v1/seller/products/{id}", {
        params: { path: { id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Could not delete the product"));
    },
    onSuccess: async () => {
      toast.success("Product deleted");
      await revalidateCatalog();
      await queryClient.invalidateQueries({ queryKey: ["seller-products"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const data = products.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            className="-translate-y-1/2 absolute top-1/2 left-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Search your products"
            aria-label="Search your products"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button asChild>
          <Link href="/dashboard/seller/products/new">
            <Plus /> New product
          </Link>
        </Button>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16" />
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.isPending
              ? Array.from({ length: 5 }, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows
                  <TableRow key={i}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-10 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              : null}
            {products.isError ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-destructive">
                  {products.error.message}
                </TableCell>
              </TableRow>
            ) : null}
            {data?.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  {q ? "No products match your search." : "You haven't added any products yet."}
                </TableCell>
              </TableRow>
            ) : null}
            {data?.items.map((product) => (
              <TableRow key={product.id}>
                <TableCell>
                  <ProductImage
                    url={product.image?.url}
                    alt=""
                    form={product.dosageForm}
                    sizes="48px"
                    className="size-12"
                  />
                </TableCell>
                <TableCell>
                  <p className="font-medium">
                    {product.name} {product.strength}
                  </p>
                  <p className="text-muted-foreground text-xs">{product.genericName}</p>
                </TableCell>
                <TableCell className="text-sm">{product.category.name}</TableCell>
                <TableCell>
                  <Price
                    priceMinor={product.priceMinor}
                    salePriceMinor={product.salePriceMinor}
                    className="text-sm"
                  />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {product.stock === 0 ? (
                    <span className="text-destructive">0</span>
                  ) : (
                    product.stock
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {product.isActive ? (
                      <Badge variant="success">Listed</Badge>
                    ) : (
                      <Badge variant="outline">Hidden</Badge>
                    )}
                    {product.requiresPrescription ? <Badge variant="outline">Rx</Badge> : null}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" asChild>
                      <Link
                        href={`/dashboard/seller/products/${product.id}`}
                        aria-label={`Edit ${product.name}`}
                      >
                        <Pencil />
                      </Link>
                    </Button>
                    <ConfirmDelete
                      title={`Delete ${product.name}?`}
                      description="This removes the product and its images. It can't be undone."
                      disabled={remove.isPending}
                      onConfirm={() => remove.mutate(product.id)}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {data && data.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {data.page} of {data.totalPages} · {data.total} products
          </span>
          <Button
            variant="outline"
            size="icon"
            disabled={page <= 1}
            onClick={() => void setParams({ page: page - 1 })}
            aria-label="Previous page"
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={page >= data.totalPages}
            onClick={() => void setParams({ page: page + 1 })}
            aria-label="Next page"
          >
            <ChevronRight />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
