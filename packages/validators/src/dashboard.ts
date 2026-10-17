import { z } from "zod";
import { idSchema } from "./common.js";
import { orderStatusSchema, orderSummarySchema } from "./order.js";

/** Products at or below this stock show up as low stock. */
export const LOW_STOCK_THRESHOLD = 10;

export const OVERVIEW_RANGES = [7, 30, 90] as const;

export const overviewQuery = z.object({
  days: z.coerce
    .number()
    .refine((value) => (OVERVIEW_RANGES as readonly number[]).includes(value), "Use 7, 30 or 90")
    .default(30),
});
export type OverviewQuery = z.infer<typeof overviewQuery>;

export const salesPointSchema = z
  .object({
    /** Calendar day in Asia/Dhaka, YYYY-MM-DD. */
    date: z.string(),
    salesMinor: z.int(),
    orders: z.int(),
  })
  .meta({ id: "SalesPoint" });

export const topProductSchema = z
  .object({
    productId: idSchema.nullable(),
    name: z.string(),
    slug: z.string(),
    quantity: z.int(),
    salesMinor: z.int(),
  })
  .meta({ id: "TopProduct" });

export const lowStockSchema = z
  .object({
    id: idSchema,
    name: z.string(),
    slug: z.string(),
    stock: z.int(),
    shopName: z.string(),
  })
  .meta({ id: "LowStockProduct" });

export const adminOverviewSchema = z.object({
  days: z.int(),
  totals: z.object({
    /** Sales from orders placed in the range, excluding cancelled and refunded ones. */
    salesMinor: z.int(),
    orders: z.int(),
    averageOrderMinor: z.int(),
    customers: z.int(),
    sellers: z.int(),
    activeProducts: z.int(),
    pendingSellerApplications: z.int(),
  }),
  salesByDay: z.array(salesPointSchema),
  ordersByStatus: z.array(z.object({ status: orderStatusSchema, count: z.int() })),
  topProducts: z.array(topProductSchema),
  lowStock: z.array(lowStockSchema),
  recentOrders: z.array(orderSummarySchema),
});
export type AdminOverview = z.output<typeof adminOverviewSchema>;

export const sellerOverviewSchema = z.object({
  days: z.int(),
  totals: z.object({
    /** The seller's items in the range, excluding cancelled ones. */
    salesMinor: z.int(),
    unitsSold: z.int(),
    orders: z.int(),
    /** Items waiting on the seller (pending or processing), any date. */
    openItems: z.int(),
    activeProducts: z.int(),
    lowStock: z.int(),
  }),
  salesByDay: z.array(salesPointSchema),
  topProducts: z.array(topProductSchema),
  lowStock: z.array(lowStockSchema),
});
export type SellerOverview = z.output<typeof sellerOverviewSchema>;
