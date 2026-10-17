import { Badge } from "@medistore/ui/components/badge";
import { cn } from "@medistore/ui/lib/utils";
import {
  FULFILLMENT_STATUS_LABELS,
  type FulfillmentStatus,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@medistore/validators";

const TONE: Record<OrderStatus | FulfillmentStatus, string> = {
  pending_payment: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  awaiting_rx: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  pending: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  placed: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  rx_approved: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  processing: "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  shipped: "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  delivered: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  cancelled: "border-border bg-muted text-muted-foreground",
  refunded: "border-border bg-muted text-muted-foreground",
};

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={cn(TONE[status], className)}>
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}

export function FulfillmentBadge({
  status,
  className,
}: {
  status: FulfillmentStatus;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={cn(TONE[status], className)}>
      {FULFILLMENT_STATUS_LABELS[status]}
    </Badge>
  );
}
