import { randomBytes } from "node:crypto";
import { Prisma } from "@medistore/db";
import type {
  AdminBulkProductsInput,
  AdminBulkProductsResult,
  AdminProductList,
  AdminProductListQuery,
  CreateProductInput,
  ProductCsvRow,
  ProductDetail,
  ProductImage,
  ProductImportResponse,
  ProductList,
  ProductListQuery,
  ProductSummary,
  RatingSummary,
  UpdateProductInput,
} from "@medistore/validators";
import { productCsvRowSchema, slugify } from "@medistore/validators";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { parse } from "csv-parse/sync";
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

  private productKeyParts(
    name: string,
    genericName: string,
    manufacturer: string,
    strength: string | null,
  ): string {
    return JSON.stringify(
      [name, genericName, manufacturer, strength].map(
        (value) => value?.trim().toLowerCase() ?? null,
      ),
    );
  }

  private productKey(row: ProductCsvRow): string {
    return this.productKeyParts(row.name, row.genericName, row.manufacturer, row.strength);
  }

  private async findExistingProducts(rows: ProductCsvRow[]): Promise<Set<string>> {
    if (rows.length === 0) return new Set();
    const products = await this.prisma.product.findMany({
      where: {
        OR: rows.map((row) => ({
          name: row.name,
          genericName: row.genericName,
          manufacturer: row.manufacturer,
          strength: row.strength,
        })),
      },
      select: { name: true, genericName: true, manufacturer: true, strength: true },
    });
    return new Set(
      products.map((product) =>
        this.productKeyParts(
          product.name,
          product.genericName,
          product.manufacturer,
          product.strength,
        ),
      ),
    );
  }

  private parseImportCsv(csv: string): Record<string, string>[] {
    let records: Record<string, string>[];
    try {
      records = parse(csv, {
        bom: true,
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as Record<string, string>[];
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown CSV error";
      throw new BadRequestException(`Could not parse CSV: ${message}`);
    }

    const headers = records[0] ? Object.keys(records[0]) : [];
    const required = [
      "name",
      "genericName",
      "dosageForm",
      "manufacturer",
      "description",
      "price",
      "stock",
      "categoryPath",
    ];
    const missing = required.filter((column) => !headers.includes(column));
    if (missing.length > 0) {
      throw new BadRequestException(`Missing CSV columns: ${missing.join(", ")}`);
    }
    return records;
  }

  private validateImportRows(records: Record<string, string>[]) {
    const errors = new Map<number, string>();
    const rows: { row: number; data: ProductCsvRow }[] = [];
    records.forEach((record, index) => {
      const row = index + 2;
      const parsed = productCsvRowSchema.safeParse(record);
      if (!parsed.success) {
        errors.set(
          row,
          parsed.error.issues
            .map((issue) => `${issue.path.join(".") || "row"}: ${issue.message}`)
            .join("; "),
        );
        return;
      }
      rows.push({ row, data: parsed.data });
    });
    return { rows, errors };
  }

  private async resolveCategories(rows: ProductCsvRow[]): Promise<Map<string, string | null>> {
    const paths = [...new Set(rows.map((row) => row.categoryPath))];
    const result = new Map<string, string | null>();
    for (const path of paths) {
      const segments = path
        .split("/")
        .map((segment) => segment.trim())
        .filter(Boolean);
      let parentId: string | null = null;
      let found = true;
      for (const segment of segments) {
        const category: { id: string } | null = await this.prisma.category.findFirst({
          where: parentId
            ? {
                parentId,
                OR: [
                  { slug: slugify(segment) },
                  { name: { equals: segment, mode: "insensitive" } },
                ],
              }
            : {
                parentId: null,
                OR: [
                  { slug: slugify(segment) },
                  { name: { equals: segment, mode: "insensitive" } },
                ],
              },
          select: { id: true },
        });
        if (!category) {
          found = false;
          break;
        }
        parentId = category.id;
      }
      result.set(path, found ? parentId : null);
    }
    return result;
  }

  private chunk<T>(items: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let index = 0; index < items.length; index += size) {
      chunks.push(items.slice(index, index + size));
    }
    return chunks;
  }

  private buildResponse(
    total: number,
    valid: number,
    created: number,
    errors: Map<number, string>,
  ): ProductImportResponse {
    const entries = [...errors.entries()].slice(0, 200);
    return {
      total,
      valid,
      created,
      invalid: errors.size,
      truncated: errors.size > 200,
      errors: entries.map(([row, message]) => ({ row, message })),
    };
  }

  async importProducts(
    csv: string,
    sellerId: string,
    dryRun: boolean,
  ): Promise<ProductImportResponse> {
    const records = this.parseImportCsv(csv);
    const { rows, errors } = this.validateImportRows(records);
    const categoryMap =
      rows.length > 0 ? await this.resolveCategories(rows.map((row) => row.data)) : new Map();

    for (const item of rows) {
      if (!categoryMap.get(item.data.categoryPath)) {
        errors.set(item.row, `Category not found: ${item.data.categoryPath}`);
      }
    }

    const valid = rows.filter((item) => !errors.has(item.row));
    const batches = this.chunk(valid, 200);
    const seen = new Set<string>();

    for (const batch of batches) {
      const existing = await this.findExistingProducts(batch.map((item) => item.data));
      for (const item of batch) {
        const key = this.productKey(item.data);
        if (seen.has(key) || existing.has(key)) {
          errors.set(
            item.row,
            "Duplicate product (same name, generic name, manufacturer, and strength)",
          );
        }
      }
      for (const item of batch) seen.add(this.productKey(item.data));
    }

    if (dryRun || errors.size > 0) {
      return this.buildResponse(records.length, records.length - errors.size, 0, errors);
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        for (const batch of batches) {
          for (const item of batch) {
            const { categoryPath, ...fields } = item.data;
            const categoryId = categoryMap.get(categoryPath);
            if (!categoryId) throw new BadRequestException("Category not found");
            await tx.product.create({
              data: {
                ...fields,
                slug: await this.uniqueSlug(
                  [item.data.name, item.data.strength].filter(Boolean).join(" "),
                ),
                sellerId,
                categoryId,
                images: { create: [] },
              },
            });
          }
        }
      });
    } catch {
      throw new BadRequestException("Import failed; nothing was written.");
    }

    return this.buildResponse(records.length, valid.length, valid.length, new Map());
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

  async adminBulkUpdate(input: AdminBulkProductsInput): Promise<AdminBulkProductsResult> {
    const { ids, action, categoryId, stock } = input;

    if (action === "setCategory") {
      if (!categoryId) throw new BadRequestException("Category is required");
      await this.assertCategoryExists(categoryId);
      const result = await this.prisma.product.updateMany({
        where: { id: { in: ids } },
        data: { categoryId },
      });
      return { requested: ids.length, updated: result.count };
    }

    if (action === "setStock") {
      if (stock === undefined) throw new BadRequestException("Stock is required");
      const result = await this.prisma.product.updateMany({
        where: { id: { in: ids } },
        data: { stock },
      });
      return { requested: ids.length, updated: result.count };
    }

    const result = await this.prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { isActive: action === "activate" },
    });
    return { requested: ids.length, updated: result.count };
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
