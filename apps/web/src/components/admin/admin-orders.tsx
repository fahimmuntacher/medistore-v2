"use client";

import { Button } from "@medistore/ui/components/button";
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
import { formatMoney, ORDER_STATUS_LABELS, ORDER_STATUSES } from "@medistore/validators";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import { OrderStatusBadge } from "@/components/orders/status-badge";
import { api, apiErrorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

const PAGE_SIZE = 20;
const ALL = "all";

export function AdminOrders() {
  const [{ status, q, page }, setParams] = useQueryStates({
    status: parseAsStringLiteral([ALL, ...ORDER_STATUSES] as const).withDefault(ALL),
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
    queryKey: ["admin-orders", { status, q, page }],
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/admin/orders", {
        params: {
          query: {
            page,
            limit: PAGE_SIZE,
            q: q || undefined,
            status: status === ALL ? undefined : status,
          },
        },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not load orders"));
      return data;
    },
    placeholderData: keepPreviousData,
  });
  const data = orders.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            className="-translate-y-1/2 absolute top-1/2 left-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Order number, customer name or email"
            aria-label="Search orders"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          value={status}
          onValueChange={(value) =>
            void setParams({ status: value === ALL ? null : (value as typeof status), page: null })
          }
        >
          <SelectTrigger className="w-52" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {ORDER_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Placed</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.isPending ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <Skeleton className="h-24 w-full" />
                </TableCell>
              </TableRow>
            ) : null}
            {orders.isError ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-destructive">
                  {orders.error.message}
                </TableCell>
              </TableRow>
            ) : null}
            {data?.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  No orders match.
                </TableCell>
              </TableRow>
            ) : null}
            {data?.items.map((order) => (
              <TableRow key={order.id}>
                <TableCell>
                  <Link
                    href={`/dashboard/admin/orders/${order.number}`}
                    className="font-medium font-mono text-sm hover:text-primary"
                  >
                    {order.number}
                  </Link>
                </TableCell>
                <TableCell>
                  <p className="text-sm">{order.customer.name}</p>
                  <p className="text-muted-foreground text-xs">{order.customer.email}</p>
                </TableCell>
                <TableCell className="text-sm">{formatDateTime(order.createdAt)}</TableCell>
                <TableCell>
                  <OrderStatusBadge status={order.status} />
                </TableCell>
                <TableCell className="text-right tabular-nums">{order.itemCount}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(order.totalMinor)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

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
