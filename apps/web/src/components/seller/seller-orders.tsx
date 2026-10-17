"use client";

import { Button } from "@medistore/ui/components/button";
import { Card, CardContent, CardHeader } from "@medistore/ui/components/card";
import { Input } from "@medistore/ui/components/input";
import { Skeleton } from "@medistore/ui/components/skeleton";
import { cn } from "@medistore/ui/lib/utils";
import {
  FULFILLMENT_STATUS_LABELS,
  FULFILLMENT_STATUSES,
  formatMoney,
} from "@medistore/validators";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ItemActions } from "@/components/orders/item-actions";
import { FulfillmentBadge, OrderStatusBadge } from "@/components/orders/status-badge";
import { ProductImage } from "@/components/product-image";
import { api, apiErrorMessage } from "@/lib/api";
import { formatAddress, formatDateTime } from "@/lib/format";

const PAGE_SIZE = 10;
const FILTERS = ["all", ...FULFILLMENT_STATUSES] as const;

export function SellerOrders() {
  const queryClient = useQueryClient();
  const [{ status, q, page }, setParams] = useQueryStates({
    status: parseAsStringLiteral(FILTERS).withDefault("all"),
    q: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
  });
  const [search, setSearch] = useState(q);

  useEffect(() => {
    const id = setTimeout(() => {
      if (search !== q) void setParams({ q: search || null, page: null });
    }, 300);
    return () => clearTimeout(id);
  }, [search, q, setParams]);

  const orders = useQuery({
    queryKey: ["seller-orders", { status, q, page }],
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/seller/orders", {
        params: {
          query: {
            page,
            limit: PAGE_SIZE,
            q: q || undefined,
            status: status === "all" ? undefined : status,
          },
        },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not load orders"));
      return data;
    },
    placeholderData: keepPreviousData,
  });

  const move = useMutation({
    mutationFn: async ({
      id,
      to,
    }: {
      id: string;
      to: "processing" | "shipped" | "delivered" | "cancelled";
    }) => {
      const { data, error } = await api.PATCH("/api/v1/seller/order-items/{id}", {
        params: { path: { id } },
        body: { status: to },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not update the item"));
      return { to };
    },
    onSuccess: async ({ to }) => {
      toast.success(`Item ${FULFILLMENT_STATUS_LABELS[to].toLowerCase()}`);
      await queryClient.invalidateQueries({ queryKey: ["seller-orders"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const data = orders.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap rounded-md border bg-muted p-1"
          role="tablist"
          aria-label="Item status"
        >
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              role="tab"
              aria-selected={status === filter}
              onClick={() =>
                void setParams({ status: filter === "all" ? null : filter, page: null })
              }
              className={cn(
                "rounded px-3 py-1 font-medium text-sm transition-colors",
                status === filter
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {filter === "all" ? "All" : FULFILLMENT_STATUS_LABELS[filter]}
            </button>
          ))}
        </div>
        <div className="relative w-full max-w-xs">
          <Search
            className="-translate-y-1/2 absolute top-1/2 left-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Order number"
            aria-label="Search by order number"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {orders.isPending ? <Skeleton className="h-40 w-full" /> : null}
      {orders.isError ? <p className="text-destructive text-sm">{orders.error.message}</p> : null}
      {data?.items.length === 0 ? (
        <p className="rounded-lg border py-10 text-center text-muted-foreground">
          {status === "all" && !q ? "No orders yet." : "No orders match."}
        </p>
      ) : null}

      {data?.items.map((order) => (
        <Card key={order.id} className="gap-4">
          <CardHeader className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold">{order.number}</span>
                <OrderStatusBadge status={order.status} />
              </div>
              <p className="text-muted-foreground text-xs">
                {formatDateTime(order.createdAt)} · Cash on delivery · Your share{" "}
                {formatMoney(order.sellerTotalMinor)}
              </p>
            </div>
            <div className="max-w-xs text-right text-sm">
              <p className="font-medium">{order.shippingAddress.recipient}</p>
              <p className="text-muted-foreground text-xs">
                {formatAddress(order.shippingAddress)}
              </p>
              <p className="text-muted-foreground text-xs">{order.shippingAddress.phone}</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {order.note ? (
              <p className="rounded-md bg-muted px-3 py-2 text-sm">
                <span className="font-medium">Customer note:</span> {order.note}
              </p>
            ) : null}
            <ul className="divide-y rounded-md border">
              {order.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-3 p-3">
                  <ProductImage
                    url={item.imageUrl}
                    alt=""
                    sizes="48px"
                    className="size-12 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm">{item.productName}</p>
                    <p className="text-muted-foreground text-xs">
                      {item.quantity} × {formatMoney(item.unitPriceMinor)} ={" "}
                      {formatMoney(item.lineTotalMinor)}
                      {item.requiresPrescription ? " · Prescription item" : null}
                    </p>
                  </div>
                  <FulfillmentBadge status={item.fulfillmentStatus} />
                  <ItemActions
                    status={item.fulfillmentStatus}
                    disabled={move.isPending || order.status === "cancelled"}
                    onMove={(to) => move.mutate({ id: item.id, to })}
                  />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}

      {data && data.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {data.page} of {data.totalPages} · {data.total} orders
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
