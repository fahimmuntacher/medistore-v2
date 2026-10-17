import type { FulfillmentStatus, OrderStatus } from "@medistore/validators";

// The order and item state machines. Every status change goes through here.
//
// Order:  pending_payment → placed → (awaiting_rx → rx_approved) → processing → shipped → delivered
//         with cancelled / refunded as terminal states.
// Item:   pending → processing → shipped → delivered, or cancelled before it ships.
//
// Sellers move their own items; the order status then rolls up from all items.

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["placed", "awaiting_rx", "cancelled"],
  placed: ["processing", "shipped", "delivered", "cancelled"],
  awaiting_rx: ["rx_approved", "cancelled"],
  rx_approved: ["processing", "shipped", "delivered", "cancelled"],
  processing: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered"],
  delivered: ["refunded"],
  cancelled: ["refunded"],
  refunded: [],
};

const ITEM_TRANSITIONS: Record<FulfillmentStatus, readonly FulfillmentStatus[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

/** Order states in which sellers work on their items. */
const FULFILLABLE: readonly OrderStatus[] = ["placed", "rx_approved", "processing", "shipped"];

/** Before any seller has started on it. */
const CUSTOMER_CANCELLABLE: readonly OrderStatus[] = [
  "pending_payment",
  "placed",
  "awaiting_rx",
  "rx_approved",
];

export function canMoveOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function canMoveItem(from: FulfillmentStatus, to: FulfillmentStatus): boolean {
  return ITEM_TRANSITIONS[from].includes(to);
}

export function isFulfillable(status: OrderStatus): boolean {
  return FULFILLABLE.includes(status);
}

/** The order status implied by its items' statuses. */
export function rollUpStatus(current: OrderStatus, items: FulfillmentStatus[]): OrderStatus {
  const active = items.filter((status) => status !== "cancelled");
  if (active.length === 0) return "cancelled";
  if (active.every((status) => status === "delivered")) return "delivered";
  if (active.every((status) => status === "shipped" || status === "delivered")) return "shipped";
  if (active.some((status) => status !== "pending")) return "processing";
  return current;
}

/** Customers may cancel until a seller starts on any item. */
export function customerCanCancel(status: OrderStatus, items: FulfillmentStatus[]): boolean {
  return (
    CUSTOMER_CANCELLABLE.includes(status) &&
    items.every((item) => item === "pending" || item === "cancelled")
  );
}

/** Admins may cancel until anything has shipped. */
export function adminCanCancel(status: OrderStatus, items: FulfillmentStatus[]): boolean {
  return (
    canMoveOrder(status, "cancelled") &&
    items.every((item) => item === "pending" || item === "processing" || item === "cancelled")
  );
}
