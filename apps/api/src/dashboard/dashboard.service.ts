import { Prisma } from "@medistore/db";
import type { AdminOverview, OrderStatus, SellerOverview } from "@medistore/validators";
import { LOW_STOCK_THRESHOLD } from "@medistore/validators";
import { Injectable } from "@nestjs/common";
import { OrdersService } from "../orders/orders.service";
import { PrismaService } from "../prisma/prisma.service";

// Sales count orders that are going ahead: not cancelled or refunded, and not
// waiting on an online payment. Days are calendar days in Dhaka (UTC+6, no DST).

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const NOT_SALES: OrderStatus[] = ["pending_payment", "cancelled", "refunded"];

const dhakaDay = (column: Prisma.Sql) =>
  Prisma.sql`to_char((${column} AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD')`;

const salesOrder = Prisma.sql`o."status"::text NOT IN (${Prisma.join(NOT_SALES)})`;

interface DayRow {
  date: string;
  salesMinor: number;
  orders: number;
}

interface TopRow {
  productId: string | null;
  name: string;
  slug: string;
  quantity: number;
  salesMinor: number;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

  async admin(days: number): Promise<AdminOverview> {
    const { since, dates } = range(days);

    const [byDay, statuses, top, lowStock, recentOrders, counts] = await Promise.all([
      this.prisma.$queryRaw<DayRow[]>`
        SELECT ${dhakaDay(Prisma.sql`o."createdAt"`)} AS date,
               COALESCE(sum(o."totalMinor"), 0)::int AS "salesMinor",
               count(*)::int AS orders
        FROM "order" o
        WHERE o."createdAt" >= ${since} AND ${salesOrder}
        GROUP BY 1`,
      this.prisma.order.groupBy({
        by: ["status"],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
      }),
      this.topProducts(since, Prisma.sql`TRUE`),
      this.lowStock({}),
      this.orders.recent(6),
      Promise.all([
        this.prisma.user.count({ where: { role: "customer" } }),
        this.prisma.user.count({ where: { role: "seller" } }),
        this.prisma.product.count({ where: { isActive: true } }),
        this.prisma.sellerProfile.count({ where: { status: "pending" } }),
      ]),
    ]);

    const salesByDay = fill(dates, byDay);
    const salesMinor = sum(salesByDay, "salesMinor");
    const orders = sum(salesByDay, "orders");
    const [customers, sellers, activeProducts, pendingSellerApplications] = counts;

    return {
      days,
      totals: {
        salesMinor,
        orders,
        averageOrderMinor: orders ? Math.round(salesMinor / orders) : 0,
        customers,
        sellers,
        activeProducts,
        pendingSellerApplications,
      },
      salesByDay,
      ordersByStatus: statuses
        .map((group) => ({ status: group.status, count: group._count._all }))
        .sort((a, b) => b.count - a.count),
      topProducts: top,
      lowStock,
      recentOrders,
    };
  }

  async seller(sellerId: string, days: number): Promise<SellerOverview> {
    const { since, dates } = range(days);
    const mine = Prisma.sql`i."sellerId" = ${sellerId}`;

    const [byDay, top, lowStock, lowStockCount, activeProducts, openItems] = await Promise.all([
      this.prisma.$queryRaw<(DayRow & { units: number })[]>`
        SELECT ${dhakaDay(Prisma.sql`o."createdAt"`)} AS date,
               COALESCE(sum(i."unitPriceMinor" * i."quantity"), 0)::int AS "salesMinor",
               count(DISTINCT o."id")::int AS orders,
               COALESCE(sum(i."quantity"), 0)::int AS units
        FROM order_item i JOIN "order" o ON o."id" = i."orderId"
        WHERE ${mine} AND o."createdAt" >= ${since} AND ${salesOrder}
          AND i."fulfillmentStatus" <> 'cancelled'
        GROUP BY 1`,
      this.topProducts(since, mine),
      this.lowStock({ sellerId }),
      this.prisma.product.count({
        where: { sellerId, isActive: true, stock: { lte: LOW_STOCK_THRESHOLD } },
      }),
      this.prisma.product.count({ where: { sellerId, isActive: true } }),
      this.prisma.orderItem.count({
        where: {
          sellerId,
          fulfillmentStatus: { in: ["pending", "processing"] },
          order: { status: { notIn: [...NOT_SALES, "awaiting_rx"] } },
        },
      }),
    ]);

    const salesByDay = fill(dates, byDay);

    return {
      days,
      totals: {
        salesMinor: sum(salesByDay, "salesMinor"),
        unitsSold: byDay.reduce((total, row) => total + row.units, 0),
        orders: sum(salesByDay, "orders"),
        openItems,
        activeProducts,
        lowStock: lowStockCount,
      },
      salesByDay,
      topProducts: top,
      lowStock,
    };
  }

  private topProducts(since: Date, scope: Prisma.Sql) {
    return this.prisma.$queryRaw<TopRow[]>`
      SELECT i."productId" AS "productId",
             max(i."productName") AS name,
             max(i."productSlug") AS slug,
             sum(i."quantity")::int AS quantity,
             sum(i."unitPriceMinor" * i."quantity")::int AS "salesMinor"
      FROM order_item i JOIN "order" o ON o."id" = i."orderId"
      WHERE ${scope} AND o."createdAt" >= ${since} AND ${salesOrder}
        AND i."fulfillmentStatus" <> 'cancelled'
      GROUP BY i."productId", i."productSlug"
      ORDER BY "salesMinor" DESC
      LIMIT 5`;
  }

  private async lowStock(where: Prisma.ProductWhereInput) {
    const rows = await this.prisma.product.findMany({
      where: { ...where, isActive: true, stock: { lte: LOW_STOCK_THRESHOLD } },
      select: {
        id: true,
        name: true,
        strength: true,
        slug: true,
        stock: true,
        seller: { select: { name: true, sellerProfile: { select: { shopName: true } } } },
      },
      orderBy: [{ stock: "asc" }, { name: "asc" }],
      take: 8,
    });
    return rows.map((row) => ({
      id: row.id,
      name: [row.name, row.strength].filter(Boolean).join(" "),
      slug: row.slug,
      stock: row.stock,
      shopName: row.seller.sellerProfile?.shopName ?? row.seller.name,
    }));
  }
}

/** The first instant of the range and every Dhaka date in it, oldest first. */
function range(days: number) {
  const now = Date.now();
  const todayStart = Math.floor((now + DHAKA_OFFSET_MS) / DAY_MS) * DAY_MS - DHAKA_OFFSET_MS;
  const since = new Date(todayStart - (days - 1) * DAY_MS);
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(since.getTime() + i * DAY_MS + DHAKA_OFFSET_MS).toISOString().slice(0, 10),
  );
  return { since, dates };
}

function fill(dates: string[], rows: DayRow[]) {
  const byDate = new Map(rows.map((row) => [row.date, row]));
  return dates.map((date) => ({
    date,
    salesMinor: byDate.get(date)?.salesMinor ?? 0,
    orders: byDate.get(date)?.orders ?? 0,
  }));
}

function sum<T>(rows: T[], key: { [K in keyof T]: T[K] extends number ? K : never }[keyof T]) {
  return rows.reduce((total, row) => total + (row[key] as number), 0);
}
