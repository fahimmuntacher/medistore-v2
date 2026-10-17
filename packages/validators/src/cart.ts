import { z } from "zod";
import { idSchema } from "./common.js";
import { productSummarySchema } from "./product.js";

/** Most units of one product a single order may contain. */
export const MAX_LINE_QUANTITY = 20;
/** Most distinct products in a cart. */
export const MAX_CART_LINES = 50;

const quantity = z.int().min(1).max(MAX_LINE_QUANTITY, `At most ${MAX_LINE_QUANTITY} per item`);

export const setCartItemInput = z.object({ quantity });
export type SetCartItemInput = z.infer<typeof setCartItemInput>;

export const cartLineInput = z.object({ productId: idSchema, quantity });
export type CartLineInput = z.infer<typeof cartLineInput>;

/** A guest cart, sent to be priced (preview) or merged into the server cart after login. */
export const cartLinesInput = z.object({ items: z.array(cartLineInput).max(MAX_CART_LINES) });
export type CartLinesInput = z.infer<typeof cartLinesInput>;

// ─── Pricing ─────────────────────────────────────────────────────────────────

export const shippingSettingsSchema = z.object({
  /** Flat delivery charge per order. */
  flatMinor: z.int().min(0).max(1_000_000),
  /** Orders whose (sale-aware) item total reaches this ship free; null disables it. */
  freeOverMinor: z.int().min(0).max(100_000_000).nullable(),
});
export type ShippingSettings = z.infer<typeof shippingSettingsSchema>;

export const orderTotalsSchema = z
  .object({
    /** Items at list price. */
    subtotalMinor: z.int(),
    /** Sale savings. */
    discountMinor: z.int(),
    shippingMinor: z.int(),
    totalMinor: z.int(),
  })
  .meta({ id: "OrderTotals" });
export type OrderTotals = z.infer<typeof orderTotalsSchema>;

export interface PricedLine {
  listPriceMinor: number;
  unitPriceMinor: number;
  quantity: number;
}

/** Order totals for a set of lines. The cart and checkout both price through this. */
export function priceLines(lines: PricedLine[], shipping: ShippingSettings): OrderTotals {
  let subtotalMinor = 0;
  let discountMinor = 0;
  for (const line of lines) {
    subtotalMinor += line.listPriceMinor * line.quantity;
    discountMinor += (line.listPriceMinor - line.unitPriceMinor) * line.quantity;
  }
  const itemsMinor = subtotalMinor - discountMinor;
  const free =
    lines.length === 0 || (shipping.freeOverMinor !== null && itemsMinor >= shipping.freeOverMinor);
  const shippingMinor = free ? 0 : shipping.flatMinor;
  return { subtotalMinor, discountMinor, shippingMinor, totalMinor: itemsMinor + shippingMinor };
}

// ─── Responses ───────────────────────────────────────────────────────────────

export const CART_ISSUES = ["unavailable", "out_of_stock", "insufficient_stock"] as const;
export const cartIssueSchema = z.enum(CART_ISSUES);
export type CartIssue = z.infer<typeof cartIssueSchema>;

export const cartLineSchema = z
  .object({
    product: productSummarySchema,
    quantity: z.int(),
    unitPriceMinor: z.int(),
    lineTotalMinor: z.int(),
    /** Why this line can't be ordered as is; null when it can. */
    issue: cartIssueSchema.nullable(),
  })
  .meta({ id: "CartLine" });
export type CartLine = z.infer<typeof cartLineSchema>;

export const cartSchema = z.object({
  items: z.array(cartLineSchema),
  /** Priced from the lines without issues. */
  totals: orderTotalsSchema,
  itemCount: z.int(),
  canCheckout: z.boolean(),
  shipping: shippingSettingsSchema,
});
export type Cart = z.infer<typeof cartSchema>;
