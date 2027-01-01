"use client";

import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import { Checkbox } from "@medistore/ui/components/checkbox";
import { Input } from "@medistore/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@medistore/ui/components/select";
import { Skeleton } from "@medistore/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@medistore/ui/components/table";
import type { AdminBulkProductsInput } from "@medistore/validators";
import { effectivePriceMinor, formatMoney } from "@medistore/validators";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search, Upload } from "lucide-react";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminProductImportDialog } from "@/components/admin/admin-product-import-dialog";
import { ProductImage } from "@/components/product-image";
import { api } from "@/lib/api";

const PAGE_SIZE = 20;
const STATUSES = ["active", "inactive", "all"] as const;
const STOCK_FILTERS = ["any", "in"] as const;

const STATUS_LABELS: Record<(typeof STATUSES)[number], string> = {
  active: "Active",
  inactive: "Inactive",
  all: "All",
};

const STOCK_LABELS: Record<(typeof STOCK_FILTERS)[number], string> = {
  any: "Any stock",
  in: "In stock",
};

export function AdminProductsBrowser() {
  const [{ q, status, inStock, category, page }, setParams] = useQueryStates({
    q: parseAsString.withDefault(""),
    status: parseAsStringLiteral(STATUSES).withDefault("active"),
    inStock: parseAsStringLiteral(STOCK_FILTERS).withDefault("any"),
    category: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
  });

  const [search, setSearch] = useState(q);
  const [importOpen, setImportOpen] = useState(false);
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<
    "activate" | "deactivate" | "setCategory" | "setStock"
  >("activate");
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkStock, setBulkStock] = useState("");
  const [bulkPending, setBulkPending] = useState(false);
  const filtersKey = `${q}|${status}|${inStock}|${category}|${page}`;
  const [selectionKey, setSelectionKey] = useState(filtersKey);

  useEffect(() => {
    const id = setTimeout(() => {
      if (search !== q) void setParams({ q: search || null, page: null });
    }, 300);
    return () => clearTimeout(id);
  }, [search, q, setParams]);

  useEffect(() => {
    if (selectionKey !== filtersKey) {
      setSelected([]);
      setSelectionKey(filtersKey);
    }
  }, [filtersKey, selectionKey]);

  const categories = useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/categories");
      if (!data) throw new Error("Could not load categories");
      return data.items;
    },
  });

  const products = useQuery({
    queryKey: ["admin-products", { q, status, inStock, category, page }],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/admin/products", {
        params: {
          query: {
            q: q || undefined,
            status,
            inStock: inStock === "in" ? "true" : undefined,
            category: category || undefined,
            page,
            limit: PAGE_SIZE,
          },
        },
      });
      if (!data) throw new Error("Could not load products");
      return data;
    },
    placeholderData: keepPreviousData,
  });

  const total = products.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    if (products.data && page > totalPages) {
      void setParams({ page: totalPages });
    }
  }, [products.data, page, totalPages, setParams]);

  const pageIds = products.data?.items.map((product) => product.id) ?? [];
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

  function toggleProduct(id: string, checked: boolean) {
    setSelected((current) =>
      checked ? [...current, id] : current.filter((selectedId) => selectedId !== id),
    );
  }

  function selectPage(checked: boolean) {
    setSelected((current) => (checked ? Array.from(new Set([...current, ...pageIds])) : []));
  }

  async function applyBulk() {
    if (selected.length === 0) return;
    setBulkPending(true);
    try {
      const body: AdminBulkProductsInput =
        bulkAction === "setCategory"
          ? { ids: selected, action: "setCategory", categoryId: bulkCategory }
          : bulkAction === "setStock"
            ? { ids: selected, action: "setStock", stock: Number(bulkStock) }
            : { ids: selected, action: bulkAction };
      const { data } = await api.PATCH("/api/v1/admin/products/bulk", { body });
      if (!data) throw new Error("Could not update products");
      toast.success(`Updated ${data.updated} products`);
      setSelected([]);
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update products");
    } finally {
      setBulkPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setImportOpen(true)}>
          <Upload /> Import CSV
        </Button>
      </div>
      <AdminProductImportDialog open={importOpen} onOpenChange={setImportOpen} />

      {selected.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
          <span className="text-sm font-medium">{selected.length} selected</span>
          <Select
            value={bulkAction}
            onValueChange={(value) => {
              setBulkAction(value as typeof bulkAction);
              setBulkCategory("");
              setBulkStock("");
            }}
          >
            <SelectTrigger className="w-44" aria-label="Bulk action">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="activate">Activate</SelectItem>
              <SelectItem value="deactivate">Deactivate</SelectItem>
              <SelectItem value="setCategory">Move to category</SelectItem>
              <SelectItem value="setStock">Set stock</SelectItem>
            </SelectContent>
          </Select>

          {bulkAction === "setCategory" ? (
            <Select
              value={bulkCategory || "__none"}
              onValueChange={(value) => setBulkCategory(value === "__none" ? "" : value)}
            >
              <SelectTrigger className="w-56" aria-label="Bulk category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Choose category</SelectItem>
                {(categories.data ?? []).map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {bulkAction === "setStock" ? (
            <Input
              type="number"
              min={0}
              value={bulkStock}
              onChange={(event) => setBulkStock(event.target.value)}
              placeholder="Stock"
              className="w-28"
              aria-label="Bulk stock"
            />
          ) : null}

          <Button
            disabled={
              bulkPending ||
              (bulkAction === "setCategory" && !bulkCategory) ||
              (bulkAction === "setStock" && bulkStock === "")
            }
            onClick={() => void applyBulk()}
          >
            {bulkPending ? "Updating..." : "Apply"}
          </Button>
          <Button variant="ghost" onClick={() => setSelected([])}>
            Clear
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            className="-translate-y-1/2 absolute top-1/2 left-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Name, generic name, or strength"
            aria-label="Search products"
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <Select
          value={status}
          onValueChange={(value) => void setParams({ status: value as typeof status, page: null })}
        >
          <SelectTrigger className="w-36" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {STATUS_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={inStock}
          onValueChange={(value) =>
            void setParams({ inStock: value as typeof inStock, page: null })
          }
        >
          <SelectTrigger className="w-36" aria-label="Stock">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STOCK_FILTERS.map((value) => (
              <SelectItem key={value} value={value}>
                {STOCK_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={category || "all"}
          onValueChange={(value) =>
            void setParams({ category: value === "all" ? null : value, page: null })
          }
        >
          <SelectTrigger className="w-52" aria-label="Category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {(categories.data ?? []).map((item) => (
              <SelectItem key={item.id} value={item.slug}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={(checked) => selectPage(checked === true)}
                    aria-label="Select products on this page"
                  />
                </TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Seller</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Rx</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.isPending ? (
                <TableRow>
                  <TableCell colSpan={8}>
                    <Skeleton className="h-24 w-full" />
                  </TableCell>
                </TableRow>
              ) : null}
              {products.isError ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-destructive">
                    {products.error.message}
                  </TableCell>
                </TableRow>
              ) : null}
              {products.data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    No products match these filters.
                  </TableCell>
                </TableRow>
              ) : null}
              {products.data?.items.map((product) => {
                const price = effectivePriceMinor(product);
                const isLowStock = product.stock > 0 && product.stock <= 10;
                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      <Checkbox
                        checked={selected.includes(product.id)}
                        onCheckedChange={(checked) => toggleProduct(product.id, checked === true)}
                        aria-label={`Select ${product.name}`}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ProductImage
                          url={product.image?.url}
                          alt=""
                          form={product.dosageForm}
                          className="size-11 shrink-0"
                          sizes="44px"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{product.name}</p>
                          <p className="text-muted-foreground truncate text-xs">
                            {product.genericName}
                            {product.strength ? ` · ${product.strength}` : ""}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{product.category.name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {product.sellerName}
                    </TableCell>
                    <TableCell>
                      <p className="tabular-nums">{formatMoney(price)}</p>
                      {product.salePriceMinor !== null ? (
                        <p className="text-muted-foreground text-xs line-through">
                          {formatMoney(product.priceMinor)}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums">{product.stock}</span>
                        {product.stock === 0 ? (
                          <Badge variant="danger">Out</Badge>
                        ) : isLowStock ? (
                          <Badge variant="warning">Low</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={product.isActive ? "success" : "secondary"}>
                        {product.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {product.requiresPrescription ? <Badge variant="outline">Rx</Badge> : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {page} of {totalPages} · {total} products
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
            disabled={page >= totalPages}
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
