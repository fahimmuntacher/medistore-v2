import { formatMoney } from "@medistore/validators";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { OrderSummary } from "@/lib/types";
import { OrderStatusBadge } from "./status-badge";

/** A compact order list linking to each order. `hrefBase` switches customer/admin views. */
export function RecentOrders({
  orders,
  hrefBase = "/account/orders",
  showCustomer = false,
}: {
  orders: OrderSummary[];
  hrefBase?: string;
  showCustomer?: boolean;
}) {
  if (orders.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No orders yet.{" "}
        {showCustomer ? null : (
          <Link href="/shop" className="text-primary hover:underline">
            Start shopping
          </Link>
        )}
      </p>
    );
  }
  return (
    <ul className="divide-y rounded-md border">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            href={`${hrefBase}/${order.number}`}
            className="flex items-center gap-3 p-3 transition-colors hover:bg-muted/50"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium font-mono text-sm">{order.number}</span>
                <OrderStatusBadge status={order.status} />
              </div>
              <p className="truncate text-muted-foreground text-xs">
                {showCustomer ? `${order.customer.name} · ` : null}
                {formatDate(order.createdAt)} · {order.itemCount} item
                {order.itemCount === 1 ? "" : "s"} · {order.preview.join(", ")}
              </p>
            </div>
            <span className="font-medium text-sm tabular-nums">
              {formatMoney(order.totalMinor)}
            </span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
