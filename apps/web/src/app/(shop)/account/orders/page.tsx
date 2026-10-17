import { Button } from "@medistore/ui/components/button";
import type { Metadata } from "next";
import Link from "next/link";
import { RecentOrders } from "@/components/orders/recent-orders";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My orders" };

const PAGE_SIZE = 10;

type Props = { searchParams: Promise<{ page?: string }> };

export default async function OrdersPage({ searchParams }: Props) {
  await requireRole("any", "/account/orders");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const api = await userApi();
  const { data } = await api.GET("/api/v1/orders", {
    params: { query: { page, limit: PAGE_SIZE } },
  });
  if (!data) throw new Error("Could not load your orders");

  return (
    <div className="space-y-4">
      <RecentOrders orders={data.items} />
      {data.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {data.page} of {data.totalPages}
          </span>
          {page > 1 ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/account/orders?page=${page - 1}`}>Newer</Link>
            </Button>
          ) : null}
          {page < data.totalPages ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/account/orders?page=${page + 1}`}>Older</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
