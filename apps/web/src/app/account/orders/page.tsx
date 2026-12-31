import { Button } from "@medistore/ui/components/button";
import { Card, CardContent } from "@medistore/ui/components/card";
import { cn } from "@medistore/ui/lib/utils";
import { ORDER_STATUS_LABELS, ORDER_STATUSES, type OrderStatus } from "@medistore/validators";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/page-header";
import { RecentOrders } from "@/components/orders/recent-orders";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My orders" };

const PAGE_SIZE = 10;
const FILTERS: OrderStatus[] = ["awaiting_rx", "processing", "shipped", "delivered", "cancelled"];

type Props = { searchParams: Promise<{ page?: string; status?: string }> };

function isStatus(value: string | undefined): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value ?? "");
}

export default async function OrdersPage({ searchParams }: Props) {
  await requireRole("any", "/account/orders");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const status = isStatus(params.status) ? params.status : undefined;
  const api = await userApi();
  const { data } = await api.GET("/api/v1/orders", {
    params: { query: { page, limit: PAGE_SIZE, status } },
  });
  if (!data) throw new Error("Could not load your orders");
  const href = (next: { page?: number; status?: OrderStatus }) => {
    const query = new URLSearchParams();
    if (next.status) query.set("status", next.status);
    if (next.page && next.page > 1) query.set("page", String(next.page));
    const qs = query.toString();
    return qs ? `/account/orders?${qs}` : "/account/orders";
  };

  return (
    <div className="space-y-6">
      <PageHeader title="My orders" description="Follow each order from checkout to your door." />

      <nav className="flex flex-wrap gap-2" aria-label="Filter by status">
        {[undefined, ...FILTERS].map((value) => (
          <Link
            key={value ?? "all"}
            href={href({ status: value })}
            aria-current={value === status ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 font-medium text-sm transition-colors",
              value === status
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {value ? ORDER_STATUS_LABELS[value] : "All"}
          </Link>
        ))}
      </nav>

      <Card>
        <CardContent>
          {data.items.length === 0 && status ? (
            <p className="text-muted-foreground text-sm">
              No orders are {ORDER_STATUS_LABELS[status].toLowerCase()}.
            </p>
          ) : (
            <RecentOrders orders={data.items} />
          )}
        </CardContent>
      </Card>

      {data.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {data.page} of {data.totalPages}
          </span>
          {page > 1 ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={href({ page: page - 1, status })}>Newer</Link>
            </Button>
          ) : null}
          {page < data.totalPages ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={href({ page: page + 1, status })}>Older</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
