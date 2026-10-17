import type {
  Cart,
  CartIssue,
  CartLine,
  CartLineInput,
  ProductSummary,
} from "@medistore/validators";
import {
  effectivePriceMinor,
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  priceLines,
} from "@medistore/validators";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ProductsService } from "../products/products.service";
import { SettingsService } from "../site/settings.service";

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly settings: SettingsService,
  ) {}

  async get(userId: string): Promise<Cart> {
    const rows = await this.prisma.cartItem.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { productId: true, quantity: true },
    });
    return this.price(rows);
  }

  /** Prices a guest cart without storing it. Unknown products are dropped. */
  preview(lines: CartLineInput[]): Promise<Cart> {
    const merged = new Map<string, number>();
    for (const line of lines) {
      merged.set(line.productId, (merged.get(line.productId) ?? 0) + line.quantity);
    }
    return this.price(
      [...merged].map(([productId, quantity]) => ({
        productId,
        quantity: Math.min(quantity, MAX_LINE_QUANTITY),
      })),
    );
  }

  /** Adds to the quantity already in the cart. */
  async add(userId: string, input: CartLineInput): Promise<Cart> {
    const existing = await this.prisma.cartItem.findUnique({
      where: { userId_productId: { userId, productId: input.productId } },
      select: { quantity: true },
    });
    return this.set(userId, input.productId, (existing?.quantity ?? 0) + input.quantity);
  }

  async set(userId: string, productId: string, quantity: number): Promise<Cart> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { isActive: true, stock: true },
    });
    if (!product?.isActive) throw new NotFoundException("Product not found");
    if (quantity > MAX_LINE_QUANTITY) {
      throw new BadRequestException(`You can order at most ${MAX_LINE_QUANTITY} of an item`);
    }
    if (quantity > product.stock) {
      throw new BadRequestException(
        product.stock === 0
          ? "This product is out of stock"
          : `Only ${product.stock} left in stock`,
      );
    }

    const key = { userId_productId: { userId, productId } };
    const exists = await this.prisma.cartItem.findUnique({
      where: key,
      select: { quantity: true },
    });
    if (!exists && (await this.prisma.cartItem.count({ where: { userId } })) >= MAX_CART_LINES) {
      throw new BadRequestException(`A cart can hold up to ${MAX_CART_LINES} different products`);
    }
    await this.prisma.cartItem.upsert({
      where: key,
      create: { userId, productId, quantity },
      update: { quantity },
    });
    return this.get(userId);
  }

  async remove(userId: string, productId: string): Promise<Cart> {
    await this.prisma.cartItem.deleteMany({ where: { userId, productId } });
    return this.get(userId);
  }

  async clear(userId: string): Promise<void> {
    await this.prisma.cartItem.deleteMany({ where: { userId } });
  }

  /**
   * Folds a guest cart into the user's cart after login. Quantities add up and are
   * capped by stock and the per-item limit; unavailable products are skipped.
   */
  async merge(userId: string, lines: CartLineInput[]): Promise<Cart> {
    const ids = [...new Set(lines.map((line) => line.productId))];
    const [products, existing] = await Promise.all([
      this.prisma.product.findMany({
        where: { id: { in: ids }, isActive: true, stock: { gt: 0 } },
        select: { id: true, stock: true },
      }),
      this.prisma.cartItem.findMany({
        where: { userId },
        select: { productId: true, quantity: true },
      }),
    ]);
    const stock = new Map(products.map((p) => [p.id, p.stock]));
    const quantities = new Map(existing.map((row) => [row.productId, row.quantity]));
    const touched = new Set<string>();

    for (const line of lines) {
      const available = stock.get(line.productId);
      if (available === undefined) continue;
      if (!quantities.has(line.productId) && quantities.size >= MAX_CART_LINES) continue;
      const total = (quantities.get(line.productId) ?? 0) + line.quantity;
      quantities.set(line.productId, Math.min(total, available, MAX_LINE_QUANTITY));
      touched.add(line.productId);
    }

    await this.prisma.$transaction(
      [...touched].map((productId) => {
        const quantity = quantities.get(productId) ?? 1;
        return this.prisma.cartItem.upsert({
          where: { userId_productId: { userId, productId } },
          create: { userId, productId, quantity },
          update: { quantity },
        });
      }),
    );
    return this.get(userId);
  }

  private async price(rows: { productId: string; quantity: number }[]): Promise<Cart> {
    const [summaries, settings] = await Promise.all([
      this.products.summaries(rows.map((row) => row.productId)),
      this.settings.get(),
    ]);

    const items: CartLine[] = rows.flatMap((row) => {
      const product = summaries.get(row.productId);
      if (!product) return [];
      const unitPriceMinor = effectivePriceMinor(product);
      return [
        {
          product,
          quantity: row.quantity,
          unitPriceMinor,
          lineTotalMinor: unitPriceMinor * row.quantity,
          issue: cartIssue(product, row.quantity),
        },
      ];
    });

    const orderable = items.filter((item) => item.issue === null);
    return {
      items,
      totals: priceLines(
        orderable.map((item) => ({
          listPriceMinor: item.product.priceMinor,
          unitPriceMinor: item.unitPriceMinor,
          quantity: item.quantity,
        })),
        settings.shipping,
      ),
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      canCheckout: items.length > 0 && orderable.length === items.length,
      shipping: settings.shipping,
    };
  }
}

function cartIssue(product: ProductSummary, quantity: number): CartIssue | null {
  if (!product.isActive) return "unavailable";
  if (product.stock <= 0) return "out_of_stock";
  if (quantity > product.stock) return "insufficient_stock";
  return null;
}
