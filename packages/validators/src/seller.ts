import { z } from "zod";
import { idSchema, isoDateTime } from "./common.js";

export const SELLER_STATUSES = ["pending", "approved", "rejected"] as const;
export const sellerStatusSchema = z.enum(SELLER_STATUSES);
export type SellerStatus = z.infer<typeof sellerStatusSchema>;

export const sellerApplicationInput = z.object({
  shopName: z.string().trim().min(2).max(120),
  licenseNo: z.string().trim().min(3).max(60),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 -]{7,20}$/, "Enter a valid phone number")
    .optional(),
});
export type SellerApplicationInput = z.infer<typeof sellerApplicationInput>;

export const sellerProfileSchema = z.object({
  id: idSchema,
  userId: z.string(),
  shopName: z.string(),
  licenseNo: z.string(),
  phone: z.string().nullable(),
  status: sellerStatusSchema,
  reviewedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  user: z.object({ name: z.string(), email: z.string() }),
});
export type SellerProfile = z.output<typeof sellerProfileSchema>;

export const sellerListQuery = z.object({ status: sellerStatusSchema.optional() });

export const sellerListSchema = z.object({ items: z.array(sellerProfileSchema) });
