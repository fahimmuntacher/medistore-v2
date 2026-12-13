import { z } from "zod";
import {
  idSchema,
  isoDateTime,
  minorAmountSchema,
  paginated,
  paginationQuery,
  slugSchema,
} from "./common.js";
import { toMinor } from "./money.js";
import { ratingSummarySchema } from "./review.js";

export const DOSAGE_FORMS = [
  "tablet",
  "capsule",
  "syrup",
  "suspension",
  "injection",
  "cream",
  "ointment",
  "gel",
  "drops",
  "inhaler",
  "powder",
  "sachet",
  "suppository",
  "solution",
  "spray",
  "device",
  "other",
] as const;
export const dosageFormSchema = z.enum(DOSAGE_FORMS);
export type DosageForm = z.infer<typeof dosageFormSchema>;

export const PRODUCT_SORTS = [
  "relevance",
  "newest",
  "price_asc",
  "price_desc",
  "name_asc",
] as const;
export const productSortSchema = z.enum(PRODUCT_SORTS);
export type ProductSort = z.infer<typeof productSortSchema>;

// ─── Queries ─────────────────────────────────────────────────────────────────

export const productListQuery = paginationQuery.extend({
  /** Free-text search over name, generic name, manufacturer and description. */
  q: z.string().trim().min(1).max(100).optional(),
  /** Category slug; products in its subcategories match too. */
  category: slugSchema.optional(),
  /** Effective (sale-aware) price bounds, in minor units. */
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  rx: z.stringbool().optional(),
  inStock: z.stringbool().optional(),
  form: dosageFormSchema.optional(),
  sort: productSortSchema.default("relevance"),
});
export type ProductListQuery = z.infer<typeof productListQuery>;

// ─── Writes ──────────────────────────────────────────────────────────────────

/** Keys handed out by the upload endpoint: `products/<sellerId>/<uuid>.<ext>`. */
export const productImageKeySchema = z
  .string()
  .max(300)
  .regex(/^products\/[A-Za-z0-9_-]+\/[0-9a-f-]{36}\.(jpg|png|webp|avif)$/, "Invalid image key");

export const productImageInput = z.object({
  key: productImageKeySchema,
  alt: z.string().trim().max(200).optional(),
});

const productFields = {
  name: z.string().trim().min(2).max(160),
  genericName: z.string().trim().min(2).max(160),
  strength: z.string().trim().max(60).nullable(),
  dosageForm: dosageFormSchema,
  manufacturer: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(5000),
  requiresPrescription: z.boolean(),
  priceMinor: minorAmountSchema,
  salePriceMinor: minorAmountSchema.nullable(),
  stock: z.int().min(0).max(1_000_000),
  isActive: z.boolean(),
  categoryId: idSchema,
  /** Replaces the whole gallery; the first image is the cover. */
  images: z.array(productImageInput).max(8),
};

const salePriceBelowPrice = {
  check: (p: { priceMinor?: number; salePriceMinor?: number | null }) =>
    p.priceMinor === undefined || p.salePriceMinor == null || p.salePriceMinor < p.priceMinor,
  params: { message: "Sale price must be lower than the price", path: ["salePriceMinor"] },
};

export const createProductInput = z
  .object({
    ...productFields,
    strength: productFields.strength.default(null),
    requiresPrescription: productFields.requiresPrescription.default(false),
    salePriceMinor: productFields.salePriceMinor.default(null),
    isActive: productFields.isActive.default(true),
    images: productFields.images.default([]),
  })
  .refine(salePriceBelowPrice.check, salePriceBelowPrice.params);
export type CreateProductInput = z.infer<typeof createProductInput>;

// No defaults here: an omitted field means "leave unchanged".
export const updateProductInput = z
  .object(productFields)
  .partial()
  .refine(salePriceBelowPrice.check, salePriceBelowPrice.params);
export type UpdateProductInput = z.infer<typeof updateProductInput>;

// ─── Responses ───────────────────────────────────────────────────────────────

export const productImageSchema = z
  .object({
    id: idSchema,
    key: z.string(),
    url: z.string(),
    alt: z.string().nullable(),
    position: z.int(),
  })
  .meta({ id: "ProductImage" });
export type ProductImage = z.infer<typeof productImageSchema>;

const categoryRefSchema = z.object({ id: idSchema, name: z.string(), slug: z.string() });

export const productSummarySchema = z
  .object({
    id: idSchema,
    slug: z.string(),
    name: z.string(),
    genericName: z.string(),
    strength: z.string().nullable(),
    dosageForm: dosageFormSchema,
    manufacturer: z.string(),
    requiresPrescription: z.boolean(),
    priceMinor: z.int(),
    salePriceMinor: z.int().nullable(),
    stock: z.int(),
    isActive: z.boolean(),
    image: productImageSchema.nullable(),
    category: categoryRefSchema,
    sellerName: z.string(),
    rating: ratingSummarySchema,
  })
  .meta({ id: "ProductSummary" });
export type ProductSummary = z.infer<typeof productSummarySchema>;

export const productDetailSchema = productSummarySchema.extend({
  description: z.string(),
  images: z.array(productImageSchema),
  seller: z.object({ id: z.string(), shopName: z.string() }),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type ProductDetail = z.output<typeof productDetailSchema>;

export const productListSchema = paginated(productSummarySchema);
export type ProductList = z.infer<typeof productListSchema>;

// ─── Admin catalog ───────────────────────────────────────────────────────────
export const booleanQuery = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => value === "true");

export const adminProductListQuery = paginationQuery.extend({
  q: z.string().trim().min(1).max(100).optional(),
  category: slugSchema.optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  rx: booleanQuery.optional(),
  inStock: booleanQuery,
  form: dosageFormSchema.optional(),
  status: z.enum(["active", "inactive", "all"]).default("active"),
  sort: productSortSchema.default("newest"),
});
export type AdminProductListQuery = z.infer<typeof adminProductListQuery>;

export const adminProductListSchema = paginated(productSummarySchema);
export type AdminProductList = z.infer<typeof adminProductListSchema>;

export const adminProductImportQuery = z.object({
  sellerId: idSchema,
  dryRun: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});
export type AdminProductImportQuery = z.infer<typeof adminProductImportQuery>;

export const adminBulkProductsInput = z
  .object({
    ids: z.array(idSchema).min(1).max(500),
    action: z.enum(["activate", "deactivate", "setCategory", "setStock"]),
    categoryId: idSchema.optional(),
    stock: z.int().min(0).max(1_000_000).optional(),
  })
  .refine((row) => row.action !== "setCategory" || row.categoryId !== undefined, {
    message: "categoryId is required for setCategory",
    path: ["categoryId"],
  })
  .refine((row) => row.action !== "setStock" || row.stock !== undefined, {
    message: "stock is required for setStock",
    path: ["stock"],
  });
export type AdminBulkProductsInput = z.infer<typeof adminBulkProductsInput>;

export const adminBulkProductsResultSchema = z.object({
  requested: z.int().positive(),
  updated: z.int().nonnegative(),
});
export type AdminBulkProductsResult = z.infer<typeof adminBulkProductsResultSchema>;

// ─── CSV import ───────────────────────────────────────────────────────────────
const csvBoolean = z.enum(["true", "false"]).default("false");

/** One CSV row, before category lookup and duplicate checks. */
export const productCsvRowSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    genericName: z.string().trim().min(2).max(160),
    strength: z
      .string()
      .trim()
      .max(60)
      .optional()
      .transform((value) => value || null),
    dosageForm: dosageFormSchema,
    manufacturer: z.string().trim().min(2).max(120),
    description: z.string().trim().min(10).max(5000),
    price: z.string().trim().min(1),
    salePrice: z.string().trim().optional().default(""),
    stock: z.string().trim().regex(/^\d+$/, "Stock must be a non-negative integer"),
    requiresPrescription: csvBoolean,
    categoryPath: z.string().trim().min(1).max(200),
    isActive: csvBoolean,
  })
  .superRefine((row, context) => {
    const priceMinor = toMinor(row.price);
    if (!Number.isFinite(priceMinor) || priceMinor <= 0) {
      context.addIssue({
        code: "custom",
        message: "Price must be greater than 0",
        path: ["price"],
      });
    }
    const rawSalePrice = row.salePrice;
    const salePriceMinor = rawSalePrice ? toMinor(rawSalePrice) : null;
    if (
      rawSalePrice &&
      (salePriceMinor === null ||
        !Number.isFinite(salePriceMinor) ||
        salePriceMinor <= 0 ||
        salePriceMinor >= priceMinor)
    ) {
      context.addIssue({
        code: "custom",
        message: "Sale price must be lower than the price",
        path: ["salePrice"],
      });
    }
  })
  .transform((row) => ({
    name: row.name,
    genericName: row.genericName,
    strength: row.strength,
    dosageForm: row.dosageForm,
    manufacturer: row.manufacturer,
    description: row.description,
    priceMinor: toMinor(row.price),
    salePriceMinor: row.salePrice ? toMinor(row.salePrice) : null,
    stock: Number(row.stock),
    requiresPrescription: row.requiresPrescription === "true",
    categoryPath: row.categoryPath,
    isActive: row.isActive === "true",
  }));

export type ProductCsvRow = z.output<typeof productCsvRowSchema>;

const importIssueSchema = z.object({
  row: z.int().positive(),
  message: z.string().max(500),
});

export const productImportResponseSchema = z.object({
  total: z.int().nonnegative(),
  valid: z.int().nonnegative(),
  created: z.int().nonnegative(),
  invalid: z.int().nonnegative(),
  truncated: z.boolean(),
  errors: z.array(importIssueSchema).max(200),
});
export type ProductImportResponse = z.infer<typeof productImportResponseSchema>;

// ─── Uploads ─────────────────────────────────────────────────────────────────

export const IMAGE_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const presignImageInput = z.object({
  contentType: z.enum(IMAGE_CONTENT_TYPES),
  size: z.int().positive().max(MAX_IMAGE_BYTES, "Images must be 5 MB or smaller"),
});
export type PresignImageInput = z.infer<typeof presignImageInput>;

export const presignedUploadSchema = z.object({
  key: z.string(),
  uploadUrl: z.string(),
  publicUrl: z.string(),
  /** Headers the PUT must send exactly as given (they are part of the signature). */
  headers: z.record(z.string(), z.string()),
  expiresIn: z.int(),
});
export type PresignedUpload = z.infer<typeof presignedUploadSchema>;
