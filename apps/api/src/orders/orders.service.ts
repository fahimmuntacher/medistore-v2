import type { Prisma } from "@medistore/db";
import type {
  FulfillmentStatus,
  Order,
  OrderAddress,
  OrderItem,
  OrderList,
  OrderListQuery,
  OrderSummary,
  SellerOrder,
  SellerOrderList,
  SellerOrderListQuery,
} from "@medistore/validators";
import {
  effectivePriceMinor,
  ORDER_STATUS_LABELS,
  orderAddressSchema,
  priceLines,
} from "@medistore/validators";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AddressesService } from "../addresses/addresses.service";
import { PrismaService } from "../prisma/prisma.service";
import { SettingsService } from "../site/settings.service";
import { StorageService } from "../storage/storage.service";
import { newOrderNumber } from "./order-number";
import {
  adminCanCancel,
  canMoveItem,
  canMoveOrder,
  customerCanCancel,
  isFulfillable,
  rollUpStatus,
} from "./order-state";
import { canUploadPrescription, toPrescription } from "./prescription-view";

const itemInclude = {
  seller: { select: { id: true, name: true, sellerProfile: { select: { shopName: true } } } },
  review: { select: { id: true, rating: true, comment: true } },
} satisfies Prisma.OrderItemInclude;

const orderInclude = {
  customer: { select: { id: true, name: true, email: true } },
  items: { include: itemInclude, orderBy: { createdAt: "asc" } },
  // Only the newest prescription counts.
  prescriptions: { orderBy: { createdAt: "desc" }, take: 1 },
} satisfies Prisma.OrderInclude;

const summaryInclude = {
  customer: { select: { id: true, name: true, email: true } },
  items: { select: { productName: true, quantity: true }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
type ItemRow = OrderRow["items"][number];
type SummaryRow = Prisma.OrderGetPayload<{ include: typeof summaryInclude }>;

export type Viewer = "customer" | "admin";

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly addresses: AddressesService,
    private readonly settings: SettingsService,
    private readonly storage: StorageService,
  ) {}

  // ─── Customers ─────────────────────────────────────────────────────────────

  /**
   * Turns the user's cart into a cash-on-delivery order. Stock is taken atomically
   * (a conditional decrement per product), so two buyers can never both get the last unit.
   */
  async place(
    userId: string,
    input: { addressId: string; note?: string | undefined; scanId?: string | undefined },
  ): Promise<Order> {
    const address = await this.addresses.get(userId, input.addressId);
    const { shipping } = await this.settings.get();
    const shippingAddress: OrderAddress = {
      recipient: address.recipient,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      area: address.area,
      city: address.city,
      postalCode: address.postalCode,
    };

    const row = await this.prisma.$transaction(async (tx) => {
      // Ordered by product id so concurrent checkouts lock rows in the same order.
      const cart = await tx.cartItem.findMany({
        where: { userId },
        orderBy: { productId: "asc" },
        include: {
          product: { include: { images: { orderBy: { position: "asc" }, take: 1 } } },
        },
      });
      if (cart.length === 0) throw new BadRequestException("Your cart is empty");

      for (const { product, quantity } of cart) {
        if (!product.isActive) {
          throw new ConflictException(`${product.name} is no longer available`);
        }
        const { count } = await tx.product.updateMany({
          where: { id: product.id, isActive: true, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (count === 0) {
          const left = await tx.product.findUnique({
            where: { id: product.id },
            select: { stock: true },
          });
          throw new ConflictException(
            left?.stock
              ? `Only ${left.stock} of ${product.name} left in stock`
              : `${product.name} is out of stock`,
          );
        }
      }

      // A second checkout racing this one finds the cart already emptied and stops here.
      const removed = await tx.cartItem.deleteMany({
        where: { userId, productId: { in: cart.map((line) => line.productId) } },
      });
      if (removed.count !== cart.length) {
        throw new ConflictException("Your cart changed while ordering. Review it and try again.");
      }

      const items = cart.map(({ product, quantity }) => ({
        productId: product.id,
        sellerId: product.sellerId,
        productName: [product.name, product.strength].filter(Boolean).join(" "),
        productSlug: product.slug,
        imageKey: product.images[0]?.key ?? null,
        requiresPrescription: product.requiresPrescription,
        listPriceMinor: product.priceMinor,
        unitPriceMinor: effectivePriceMinor(product),
        quantity,
      }));

      // Orders with Rx items wait for an approved prescription before sellers see them.
      const needsPrescription = items.some((item) => item.requiresPrescription);

      const scan =
        needsPrescription && input.scanId ? await usableScan(tx, userId, input.scanId) : null;

      return tx.order.create({
        data: {
          number: newOrderNumber(),
          customerId: userId,
          status: needsPrescription ? "awaiting_rx" : "placed",
          paymentMethod: "cod",
          ...priceLines(items, shipping),
          shippingAddress,
          note: input.note ?? null,
          items: { create: items },
          ...(scan
            ? {
                prescriptions: {
                  create: {
                    customerId: userId,
                    scanId: scan.id,
                    key: scan.key,
                    fileName: scan.fileName,
                    contentType: scan.contentType,
                    size: scan.size,
                  },
                },
              }
            : {}),
        },
        include: orderInclude,
      });
    });

    return this.toOrder(row, "customer");
  }

  async listForCustomer(userId: string, query: OrderListQuery): Promise<OrderList> {
    return this.list({ customerId: userId, ...this.filters(query, false) }, query);
  }

  async getForCustomer(userId: string, number: string): Promise<Order> {
    const row = await this.prisma.order.findFirst({
      where: { number, customerId: userId },
      include: orderInclude,
    });
    if (!row) throw new NotFoundException("Order not found");
    return this.toOrder(row, "customer");
  }

  async cancelByCustomer(userId: string, number: string, reason?: string): Promise<Order> {
    const order = await this.prisma.order.findFirst({
      where: { number, customerId: userId },
      select: { id: true },
    });
    if (!order) throw new NotFoundException("Order not found");
    await this.cancel(order.id, reason ?? "Cancelled by the customer", customerCanCancel);
    return this.getForCustomer(userId, number);
  }

  // ─── Admin ─────────────────────────────────────────────────────────────────

  async listAll(query: OrderListQuery): Promise<OrderList> {
    return this.list(this.filters(query, true), query);
  }

  async getAny(number: string): Promise<Order> {
    const row = await this.prisma.order.findUnique({ where: { number }, include: orderInclude });
    if (!row) throw new NotFoundException("Order not found");
    return this.toOrder(row, "admin");
  }

  async cancelByAdmin(number: string, reason?: string): Promise<Order> {
    const order = await this.prisma.order.findUnique({ where: { number }, select: { id: true } });
    if (!order) throw new NotFoundException("Order not found");
    await this.cancel(order.id, reason ?? "Cancelled by MediStore", adminCanCancel);
    return this.getAny(number);
  }

  async moveItemAsAdmin(itemId: string, to: FulfillmentStatus): Promise<Order> {
    const orderId = await this.moveItem(itemId, to);
    const row = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: orderInclude,
    });
    return this.toOrder(row, "admin");
  }

  /** Recent orders for the admin overview. */
  async recent(take: number): Promise<OrderSummary[]> {
    const rows = await this.prisma.order.findMany({
      include: summaryInclude,
      orderBy: { createdAt: "desc" },
      take,
    });
    return rows.map(toSummary);
  }

  // ─── Sellers ───────────────────────────────────────────────────────────────

  async listForSeller(sellerId: string, query: SellerOrderListQuery): Promise<SellerOrderList> {
    const where: Prisma.OrderWhereInput = {
      // Unpaid online orders and orders waiting on a prescription aren't actionable yet.
      status: { notIn: ["pending_payment", "awaiting_rx"] },
      items: {
        some: { sellerId, ...(query.status ? { fulfillmentStatus: query.status } : {}) },
      },
      ...(query.q ? { number: { contains: query.q, mode: "insensitive" } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: {
          customer: { select: { name: true } },
          items: { where: { sellerId }, include: itemInclude, orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return {
      items: rows.map((row) => this.toSellerOrder(row)),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async moveItemAsSeller(
    sellerId: string,
    itemId: string,
    to: FulfillmentStatus,
  ): Promise<SellerOrder> {
    const orderId = await this.moveItem(itemId, to, sellerId);
    const row = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        customer: { select: { name: true } },
        items: { where: { sellerId }, include: itemInclude, orderBy: { createdAt: "asc" } },
      },
    });
    return this.toSellerOrder(row);
  }

  // ─── State changes ─────────────────────────────────────────────────────────

  /**
   * Moves one item and rolls the order status up. The order row is locked first,
   * so two sellers updating the same order at once can't race on the roll-up.
   * Returns the order id.
   */
  private async moveItem(itemId: string, to: FulfillmentStatus, sellerId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.orderItem.findUnique({
        where: { id: itemId },
        select: { orderId: true, sellerId: true },
      });
      if (!target || (sellerId && target.sellerId !== sellerId)) {
        throw new NotFoundException("Order item not found");
      }
      await tx.$queryRaw`SELECT id FROM "order" WHERE id = ${target.orderId}::uuid FOR UPDATE`;
      const order = await tx.order.findUniqueOrThrow({
        where: { id: target.orderId },
        include: { items: true },
      });
      if (!isFulfillable(order.status)) {
        throw new BadRequestException(
          `The order is ${ORDER_STATUS_LABELS[order.status].toLowerCase()}`,
        );
      }
      const item = order.items.find((row) => row.id === itemId);
      if (!item) throw new NotFoundException("Order item not found");
      if (!canMoveItem(item.fulfillmentStatus, to)) {
        throw new BadRequestException(`An item can't go from ${item.fulfillmentStatus} to ${to}`);
      }

      await tx.orderItem.update({ where: { id: itemId }, data: { fulfillmentStatus: to } });
      if (to === "cancelled") await restock(tx, [item]);

      const items = order.items.map((row) =>
        row.id === itemId ? { ...row, fulfillmentStatus: to } : row,
      );
      const status = rollUpStatus(
        order.status,
        items.map((row) => row.fulfillmentStatus),
      );
      const data: Prisma.OrderUpdateInput = {};
      if (status !== order.status) {
        if (!canMoveOrder(order.status, status)) {
          throw new BadRequestException(`The order can't go from ${order.status} to ${status}`);
        }
        data.status = status;
      }
      if (status === "delivered" && order.paymentMethod === "cod") data.paymentStatus = "paid";
      if (status === "cancelled") data.cancelReason = "Every item was cancelled by the seller";
      // A partly cancelled order is re-priced from what's left; shipping stays as charged.
      if (to === "cancelled" && status !== "cancelled") {
        const active = items.filter((row) => row.fulfillmentStatus !== "cancelled");
        const totals = priceLines(active, { flatMinor: order.shippingMinor, freeOverMinor: null });
        Object.assign(data, totals);
      }
      if (Object.keys(data).length > 0) {
        await tx.order.update({ where: { id: order.id }, data });
      }
      return order.id;
    });
  }

  private async cancel(
    orderId: string,
    reason: string,
    allowed: (status: Order["status"], items: FulfillmentStatus[]) => boolean,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "order" WHERE id = ${orderId}::uuid FOR UPDATE`;
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { items: true },
      });
      if (
        !allowed(
          order.status,
          order.items.map((item) => item.fulfillmentStatus),
        )
      ) {
        throw new BadRequestException("This order can no longer be cancelled");
      }
      const open = order.items.filter((item) => item.fulfillmentStatus !== "cancelled");
      await tx.orderItem.updateMany({
        where: { id: { in: open.map((item) => item.id) } },
        data: { fulfillmentStatus: "cancelled" },
      });
      await restock(tx, open);
      await tx.order.update({
        where: { id: orderId },
        data: { status: "cancelled", cancelReason: reason },
      });
    });
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private filters(query: OrderListQuery, admin: boolean): Prisma.OrderWhereInput {
    const where: Prisma.OrderWhereInput = query.status ? { status: query.status } : {};
    if (query.q) {
      const contains = { contains: query.q, mode: "insensitive" } as const;
      where.OR = admin
        ? [
            { number: contains },
            { customer: { email: contains } },
            { customer: { name: contains } },
          ]
        : [{ number: contains }];
    }
    return where;
  }

  private async list(where: Prisma.OrderWhereInput, query: OrderListQuery): Promise<OrderList> {
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: summaryInclude,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return {
      items: rows.map(toSummary),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  private toItem(row: ItemRow, viewer: Viewer | "seller"): OrderItem {
    return {
      id: row.id,
      productId: row.productId,
      productSlug: row.productSlug,
      productName: row.productName,
      imageUrl: row.imageKey ? this.storage.publicUrl(row.imageKey) : null,
      requiresPrescription: row.requiresPrescription,
      listPriceMinor: row.listPriceMinor,
      unitPriceMinor: row.unitPriceMinor,
      quantity: row.quantity,
      lineTotalMinor: row.unitPriceMinor * row.quantity,
      fulfillmentStatus: row.fulfillmentStatus,
      seller: {
        id: row.seller.id,
        shopName: row.seller.sellerProfile?.shopName ?? row.seller.name,
      },
      review: row.review,
      canReview:
        viewer === "customer" &&
        row.fulfillmentStatus === "delivered" &&
        row.review === null &&
        row.productId !== null,
    };
  }

  private toOrder(row: OrderRow, viewer: Viewer): Order {
    const itemStatuses = row.items.map((item) => item.fulfillmentStatus);
    const prescription = row.prescriptions[0] ?? null;
    return {
      id: row.id,
      number: row.number,
      status: row.status,
      paymentMethod: row.paymentMethod,
      paymentStatus: row.paymentStatus,
      subtotalMinor: row.subtotalMinor,
      discountMinor: row.discountMinor,
      shippingMinor: row.shippingMinor,
      totalMinor: row.totalMinor,
      shippingAddress: orderAddressSchema.parse(row.shippingAddress),
      note: row.note,
      cancelReason: row.cancelReason,
      customer: row.customer,
      items: row.items.map((item) => this.toItem(item, viewer)),
      canCancel:
        viewer === "customer"
          ? customerCanCancel(row.status, itemStatuses)
          : adminCanCancel(row.status, itemStatuses),
      needsPrescription: row.items.some((item) => item.requiresPrescription),
      prescription: prescription ? toPrescription(prescription) : null,
      canUploadPrescription:
        viewer === "customer" && canUploadPrescription(row.status, prescription?.status ?? null),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toSellerOrder(
    row: Prisma.OrderGetPayload<{
      include: { customer: { select: { name: true } }; items: { include: typeof itemInclude } };
    }>,
  ): SellerOrder {
    const items = row.items.map((item) => this.toItem(item, "seller"));
    return {
      id: row.id,
      number: row.number,
      status: row.status,
      paymentMethod: row.paymentMethod,
      shippingAddress: orderAddressSchema.parse(row.shippingAddress),
      note: row.note,
      customerName: row.customer.name,
      items,
      sellerTotalMinor: items
        .filter((item) => item.fulfillmentStatus !== "cancelled")
        .reduce((sum, item) => sum + item.lineTotalMinor, 0),
      createdAt: row.createdAt,
    };
  }
}

/** Puts cancelled quantities back on the shelf (if the product still exists). */
async function restock(
  tx: Prisma.TransactionClient,
  items: { productId: string | null; quantity: number }[],
) {
  for (const item of items) {
    if (!item.productId) continue;
    await tx.product.updateMany({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
  }
}

function toSummary(row: SummaryRow): OrderSummary {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    totalMinor: row.totalMinor,
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    preview: row.items.slice(0, 3).map((item) => item.productName),
    customer: row.customer,
    createdAt: row.createdAt,
  };
}

/** The customer's own finished scan, if it hasn't been sent with another order. */
async function usableScan(tx: Prisma.TransactionClient, customerId: string, id: string) {
  const scan = await tx.prescriptionScan.findFirst({
    where: { id, customerId, status: "ready", prescription: null },
  });
  if (!scan) {
    throw new ConflictException("That scanned prescription can't be used. Order without it.");
  }
  return scan;
}
