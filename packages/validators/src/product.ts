import { z } from "zod";
import {
  idSchema,
  isoDateTime,
  minorAmountSchema,
  paginated,
  paginationQuery,
  slugSchema,
} from "./common.js";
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
const booleanQuery = z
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
