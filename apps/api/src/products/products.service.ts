import { randomBytes } from "node:crypto";
import { Prisma } from "@medistore/db";
import type {
  AdminProductList,
  AdminProductListQuery,
  CreateProductInput,
  ProductDetail,
  ProductImage,
  ProductList,
  ProductListQuery,
  ProductSummary,
  RatingSummary,
  UpdateProductInput,
} from "@medistore/validators";
import { slugify } from "@medistore/validators";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { StorageService } from "../storage/storage.service";
import { type ProductScope, productOrderBy, productWhere } from "./product-search";

const summaryInclude = {
  category: { select: { id: true, name: true, slug: true } },
  seller: { select: { name: true, sellerProfile: { select: { shopName: true } } } },
  images: { orderBy: { position: "asc" } },
} satisfies Prisma.ProductInclude;

const detailInclude = {
  ...summaryInclude,
  seller: { select: { id: true, name: true, sellerProfile: { select: { shopName: true } } } },
} satisfies Prisma.ProductInclude;

type SummaryRow = Prisma.ProductGetPayload<{ include: typeof summaryInclude }>;
type DetailRow = Prisma.ProductGetPayload<{ include: typeof detailInclude }>;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async list(query: ProductListQuery, scope: ProductScope = {}): Promise<ProductList> {
    const where = productWhere(query, scope);
    const offset = (query.page - 1) * query.limit;

    const [page, counted] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT p."id" FROM product p WHERE ${where}
        ORDER BY ${productOrderBy(query)}
        LIMIT ${query.limit} OFFSET ${offset}`,
      this.prisma.$queryRaw<{ total: number }[]>`
        SELECT count(*)::int AS total FROM product p WHERE ${where}`,
    ]);

    const ids = page.map((row) => row.id);
    const byId = await this.summaries(ids);
    const total = counted[0]?.total ?? 0;

    return {
      items: ids.flatMap((id) => {
        const summary = byId.get(id);
        return summary ? [summary] : [];
      }),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async adminList(query: AdminProductListQuery): Promise<AdminProductList> {
    const baseWhere = productWhere(query, { includeInactive: query.status !== "active" });
    const status =
      query.status === "inactive" ? Prisma.sql`p."isActive" = false` : Prisma.sql`TRUE`;
    const where = Prisma.sql`${baseWhere} AND ${status}`;
    const offset = (query.page - 1) * query.limit;

    const [page, counted] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT p."id" FROM product p WHERE ${where}
        ORDER BY ${productOrderBy(query)}
        LIMIT ${query.limit} OFFSET ${offset}`,
      this.prisma.$queryRaw<{ total: number }[]>`
        SELECT count(*)::int AS total FROM product p WHERE ${where}`,
    ]);

    const ids = page.map((row) => row.id);
    const byId = await this.summaries(ids);
    const total = counted[0]?.total ?? 0;

    return {
      items: ids.flatMap((id) => {
        const summary = byId.get(id);
        return summary ? [summary] : [];
      }),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  /** Summaries by id, including inactive products (the cart shows them as unavailable). */
  async summaries(ids: string[]): Promise<Map<string, ProductSummary>> {
    if (ids.length === 0) return new Map();
    const [rows, ratings] = await Promise.all([
      this.prisma.product.findMany({ where: { id: { in: ids } }, include: summaryInclude }),
      this.ratings(ids),
    ]);
    return new Map(rows.map((row) => [row.id, this.toSummary(row, ratings.get(row.id))]));
  }

  /** Public product page: active products only. */
  async getBySlug(slug: string): Promise<ProductDetail> {
    const row = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      include: detailInclude,
    });
    if (!row) throw new NotFoundException("Product not found");
    return this.toDetail(row, (await this.ratings([row.id])).get(row.id));
  }

  async getOwned(sellerId: string, id: string): Promise<ProductDetail> {
    const row = await this.prisma.product.findFirst({
      where: { id, sellerId },
      include: detailInclude,
    });
    if (!row) throw new NotFoundException("Product not found");
    return this.toDetail(row, (await this.ratings([row.id])).get(row.id));
  }

  async create(sellerId: string, input: CreateProductInput): Promise<ProductDetail> {
    await this.assertCategoryExists(input.categoryId);
    this.assertOwnImages(sellerId, input.images);

    const { images, ...fields } = input;
    const row = await this.prisma.product.create({
      data: {
        ...fields,
        slug: await this.uniqueSlug([input.name, input.strength].filter(Boolean).join(" ")),
        sellerId,
        images: {
          create: images.map((image, position) => ({
            key: image.key,
            alt: image.alt ?? null,
            position,
          })),
        },
      },
      include: detailInclude,
    });
    return this.toDetail(row);
  }

  async update(sellerId: string, id: string, input: UpdateProductInput): Promise<ProductDetail> {
    const current = await this.prisma.product.findFirst({
      where: { id, sellerId },
      select: { priceMinor: true, salePriceMinor: true, images: { select: { key: true } } },
    });
    if (!current) throw new NotFoundException("Product not found");

    // The sale price must stay below the price, whichever of the two changed.
    const price = input.priceMinor ?? current.priceMinor;
    const salePrice =
      input.salePriceMinor !== undefined ? input.salePriceMinor : current.salePriceMinor;
    if (salePrice !== null && salePrice >= price) {
      throw new BadRequestException("Sale price must be lower than the price");
    }
    if (input.categoryId) await this.assertCategoryExists(input.categoryId);

    const { images, ...fields } = input;
    if (images) this.assertOwnImages(sellerId, images);

    const row = await this.prisma.$transaction(async (tx) => {
      if (images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.createMany({
          data: images.map((image, position) => ({
            productId: id,
            key: image.key,
            alt: image.alt ?? null,
            position,
          })),
        });
      }
      return tx.product.update({ where: { id }, data: fields, include: detailInclude });
    });

    if (images) {
      const kept = new Set(images.map((image) => image.key));
      await this.storage.deletePublicObjects(
        current.images.map((image) => image.key).filter((key) => !kept.has(key)),
      );
    }
    return this.toDetail(row, (await this.ratings([id])).get(id));
  }

  async remove(sellerId: string, id: string): Promise<void> {
    const current = await this.prisma.product.findFirst({
      where: { id, sellerId },
      select: { images: { select: { key: true } } },
    });
    if (!current) throw new NotFoundException("Product not found");
    await this.prisma.product.delete({ where: { id } });
    await this.storage.deletePublicObjects(current.images.map((image) => image.key));
  }

  private async ratings(productIds: string[]): Promise<Map<string, RatingSummary>> {
    const groups = await this.prisma.review.groupBy({
      by: ["productId"],
      where: { productId: { in: productIds } },
      _avg: { rating: true },
      _count: { _all: true },
    });
    return new Map(
      groups.map((group) => [
        group.productId,
        {
          average: group._avg.rating === null ? null : Math.round(group._avg.rating * 10) / 10,
          count: group._count._all,
        },
      ]),
    );
  }

  private async assertCategoryExists(id: string) {
    const found = await this.prisma.category.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new BadRequestException("Category not found");
  }

  /** Sellers may only attach images they uploaded themselves. */
  private assertOwnImages(sellerId: string, images: { key: string }[]) {
    const prefix = `products/${sellerId}/`;
    if (images.some((image) => !image.key.startsWith(prefix))) {
      throw new BadRequestException("Images must be uploaded through the upload endpoint");
    }
  }

  private async uniqueSlug(source: string): Promise<string> {
    const base = slugify(source) || "product";
    let candidate = base;
    for (let attempt = 0; attempt < 5; attempt++) {
      const taken = await this.prisma.product.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!taken) return candidate;
      candidate = `${base}-${randomBytes(3).toString("hex")}`;
    }
    return `${base}-${randomBytes(6).toString("hex")}`;
  }

  private toImage(image: SummaryRow["images"][number]): ProductImage {
    return {
      id: image.id,
      key: image.key,
      url: this.storage.publicUrl(image.key),
      alt: image.alt,
      position: image.position,
    };
  }

  private toSummary(row: SummaryRow, rating?: RatingSummary): ProductSummary {
    const cover = row.images[0];
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      genericName: row.genericName,
      strength: row.strength,
      dosageForm: row.dosageForm,
      manufacturer: row.manufacturer,
      requiresPrescription: row.requiresPrescription,
      priceMinor: row.priceMinor,
      salePriceMinor: row.salePriceMinor,
      stock: row.stock,
      isActive: row.isActive,
      image: cover ? this.toImage(cover) : null,
      category: row.category,
      sellerName: row.seller.sellerProfile?.shopName ?? row.seller.name,
      rating: rating ?? { average: null, count: 0 },
    };
  }

  private toDetail(row: DetailRow, rating?: RatingSummary): ProductDetail {
    return {
      ...this.toSummary(row, rating),
      description: row.description,
      images: row.images.map((image) => this.toImage(image)),
      seller: {
        id: row.seller.id,
        shopName: row.seller.sellerProfile?.shopName ?? row.seller.name,
      },
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
