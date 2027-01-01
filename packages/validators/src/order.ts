import { z } from "zod";
import { orderAddressSchema } from "./address.js";
import { idSchema, isoDateTime, paginated, paginationQuery } from "./common.js";
import {
  prescriptionBaseSchema,
  prescriptionSchema,
  rejectionNeedsNote,
  reviewPrescriptionFields,
} from "./prescription.js";
import { reviewedLineInput, reviewScanLineSchema } from "./scan.js";

export const ORDER_STATUSES = [
  "pending_payment",
  "placed",
  "awaiting_rx",
  "rx_approved",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const;
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const FULFILLMENT_STATUSES = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export const fulfillmentStatusSchema = z.enum(FULFILLMENT_STATUSES);
export type FulfillmentStatus = z.infer<typeof fulfillmentStatusSchema>;

export const PAYMENT_METHODS = ["cod", "sslcommerz", "stripe"] as const;
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const PAYMENT_STATUSES = ["unpaid", "paid", "refunded", "failed"] as const;
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  placed: "Placed",
  awaiting_rx: "Awaiting prescription",
  rx_approved: "Prescription approved",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const FULFILLMENT_STATUS_LABELS: Record<FulfillmentStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  sslcommerz: "SSLCommerz",
  stripe: "Card (Stripe)",
};

// ─── Writes ──────────────────────────────────────────────────────────────────

export const placeOrderInput = z.object({
  addressId: idSchema,
  // Online payments arrive in Phase 3.
  paymentMethod: z.enum(["cod"]).default("cod"),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value) => value || undefined),
  /** Sends this scanned prescription to the pharmacist with the order. */
  scanId: idSchema.optional(),
});
export type PlaceOrderInput = z.input<typeof placeOrderInput>;

export const cancelOrderInput = z.object({
  reason: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((value) => value || undefined),
});
export type CancelOrderInput = z.infer<typeof cancelOrderInput>;

/** What a seller (or admin) may move an item to; the server checks the transition. */
export const updateFulfillmentInput = z.object({
  status: z.enum(["processing", "shipped", "delivered", "cancelled"]),
});
export type UpdateFulfillmentInput = z.infer<typeof updateFulfillmentInput>;

// ─── Queries ─────────────────────────────────────────────────────────────────

export const orderListQuery = paginationQuery.extend({
  status: orderStatusSchema.optional(),
  /** Order number, or (admin) the customer's name or email. */
  q: z.string().trim().min(1).max(100).optional(),
});
export type OrderListQuery = z.infer<typeof orderListQuery>;

export const sellerOrderListQuery = paginationQuery.extend({
  /** Orders that have at least one of the seller's items in this state. */
  status: fulfillmentStatusSchema.optional(),
  q: z.string().trim().min(1).max(100).optional(),
});
export type SellerOrderListQuery = z.infer<typeof sellerOrderListQuery>;

// ─── Responses ───────────────────────────────────────────────────────────────

const personSchema = z.object({ id: z.string(), name: z.string(), email: z.string() });

export const orderItemSchema = z
  .object({
    id: idSchema,
    productId: idSchema.nullable(),
    productSlug: z.string(),
    productName: z.string(),
    imageUrl: z.string().nullable(),
    requiresPrescription: z.boolean(),
    listPriceMinor: z.int(),
    unitPriceMinor: z.int(),
    quantity: z.int(),
    lineTotalMinor: z.int(),
    fulfillmentStatus: fulfillmentStatusSchema,
    seller: z.object({ id: z.string(), shopName: z.string() }),
    /** The customer's review of this item, if any. */
    review: z.object({ id: idSchema, rating: z.int(), comment: z.string().nullable() }).nullable(),
    /** True when the customer may review it (delivered and not reviewed yet). */
    canReview: z.boolean(),
  })
  .meta({ id: "OrderItem" });
export type OrderItem = z.infer<typeof orderItemSchema>;

export const orderSchema = z.object({
  id: idSchema,
  number: z.string(),
  status: orderStatusSchema,
  paymentMethod: paymentMethodSchema,
  paymentStatus: paymentStatusSchema,
  subtotalMinor: z.int(),
  discountMinor: z.int(),
  shippingMinor: z.int(),
  totalMinor: z.int(),
  shippingAddress: orderAddressSchema,
  note: z.string().nullable(),
  cancelReason: z.string().nullable(),
  customer: personSchema,
  items: z.array(orderItemSchema),
  /** Whether the viewer may cancel the whole order now. */
  canCancel: z.boolean(),
  /** True when any item needs a prescription. */
  needsPrescription: z.boolean(),
  /** The newest prescription uploaded for this order, if any. */
  prescription: prescriptionSchema.nullable(),
  /** Whether the customer may upload a (new) prescription now. */
  canUploadPrescription: z.boolean(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type Order = z.output<typeof orderSchema>;

export const orderSummarySchema = z
  .object({
    id: idSchema,
    number: z.string(),
    status: orderStatusSchema,
    paymentMethod: paymentMethodSchema,
    paymentStatus: paymentStatusSchema,
    totalMinor: z.int(),
    itemCount: z.int(),
    /** The first few product names, for list previews. */
    preview: z.array(z.string()),
    customer: personSchema,
    createdAt: isoDateTime,
  })
  .meta({ id: "OrderSummary" });
export type OrderSummary = z.output<typeof orderSummarySchema>;

export const orderListSchema = paginated(orderSummarySchema);
export type OrderList = z.output<typeof orderListSchema>;

/** An order as one seller sees it: only their own items. */
export const sellerOrderSchema = z.object({
  id: idSchema,
  number: z.string(),
  status: orderStatusSchema,
  paymentMethod: paymentMethodSchema,
  shippingAddress: orderAddressSchema,
  note: z.string().nullable(),
  customerName: z.string(),
  items: z.array(orderItemSchema),
  /** The seller's share: their items' line totals, excluding cancelled ones. */
  sellerTotalMinor: z.int(),
  createdAt: isoDateTime,
});
export type SellerOrder = z.output<typeof sellerOrderSchema>;

export const sellerOrderListSchema = paginated(sellerOrderSchema);
export type SellerOrderList = z.output<typeof sellerOrderListSchema>;

/** A review decision, with the pharmacist's corrections when the file was scanned. */
export const reviewPrescriptionInput = reviewPrescriptionFields
  .extend({ lines: z.array(reviewedLineInput).max(40).optional() })
  .refine(...rejectionNeedsNote);
export type ReviewPrescriptionInput = z.input<typeof reviewPrescriptionInput>;

/** A prescription in the review queue, with the order it belongs to. */
export const prescriptionReviewItemSchema = prescriptionBaseSchema.extend({
  order: z.object({
    number: z.string(),
    status: orderStatusSchema,
    createdAt: isoDateTime,
    customer: personSchema,
    /** The items the prescription has to cover. */
    rxItems: z.array(
      z.object({
        productName: z.string(),
        quantity: z.int(),
        /** Whether a scanned line matches it; null when the file wasn't scanned. */
        onPrescription: z.boolean().nullable(),
      }),
    ),
  }),
  /** What the reader saw, when the customer scanned the prescription. */
  scan: z
    .object({ reader: z.string().nullable(), lines: z.array(reviewScanLineSchema) })
    .nullable(),
  reviewer: z.object({ id: z.string(), name: z.string() }).nullable(),
});
export type PrescriptionReviewItem = z.output<typeof prescriptionReviewItemSchema>;

export const prescriptionReviewListSchema = paginated(
  prescriptionReviewItemSchema.meta({ id: "PrescriptionReviewItem" }),
);
export type PrescriptionReviewList = z.output<typeof prescriptionReviewListSchema>;
