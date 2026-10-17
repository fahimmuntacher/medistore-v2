import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import { formatMoney, PAYMENT_METHOD_LABELS } from "@medistore/validators";
import Link from "next/link";
import { TotalsSummary } from "@/components/cart/cart-lines";
import { ProductImage } from "@/components/product-image";
import { formatAddress, formatDateTime } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";
import { FulfillmentBadge, OrderStatusBadge } from "./status-badge";

/**
 * Read-only order view shared by the customer and admin pages. `itemActions`
 * renders per-item controls (review button, admin status menu).
 */
export function OrderDetail({
  order,
  itemActions,
  actions,
  showCustomer = false,
}: {
  order: Order;
  itemActions?: (item: OrderItem) => React.ReactNode;
  actions?: React.ReactNode;
  showCustomer?: boolean;
}) {
  const address = order.shippingAddress;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono font-semibold text-2xl">{order.number}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-muted-foreground text-sm">
            Placed {formatDateTime(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod]}
            {order.paymentStatus === "paid" ? " · Paid" : null}
          </p>
          {order.cancelReason ? (
            <p className="text-muted-foreground text-sm">Reason: {order.cancelReason}</p>
          ) : null}
        </div>
        {actions}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                  <ProductImage
                    url={item.imageUrl}
                    alt=""
                    sizes="64px"
                    className="size-16 shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      {item.productId ? (
                        <Link
                          href={`/products/${item.productSlug}`}
                          className="font-medium text-sm hover:text-primary"
                        >
                          {item.productName}
                        </Link>
                      ) : (
                        <span className="font-medium text-sm">{item.productName}</span>
                      )}
                      <span className="font-medium text-sm tabular-nums">
                        {formatMoney(item.lineTotalMinor)}
                      </span>
                    </div>
                    <p className="text-muted-foreground text-xs">
                      {item.quantity} × {formatMoney(item.unitPriceMinor)}
                      {item.unitPriceMinor < item.listPriceMinor ? (
                        <s className="ml-1">{formatMoney(item.listPriceMinor)}</s>
                      ) : null}{" "}
                      · Sold by {item.seller.shopName}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <FulfillmentBadge status={item.fulfillmentStatus} />
                      {item.requiresPrescription ? (
                        <span className="text-muted-foreground text-xs">Prescription item</span>
                      ) : null}
                      {itemActions?.(item)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <TotalsSummary totals={order} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Delivery</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">{address.recipient}</p>
              <p className="text-muted-foreground">{formatAddress(address)}</p>
              <p className="text-muted-foreground">{address.phone}</p>
              {order.note ? (
                <p className="pt-2 text-muted-foreground">
                  <span className="font-medium text-foreground">Note:</span> {order.note}
                </p>
              ) : null}
            </CardContent>
          </Card>
          {showCustomer ? (
            <Card>
              <CardHeader>
                <CardTitle>Customer</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-medium">{order.customer.name}</p>
                <p className="text-muted-foreground">{order.customer.email}</p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
