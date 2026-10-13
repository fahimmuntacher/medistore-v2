import { z } from "zod";
import { idSchema, slugSchema } from "./common.js";

export const categorySchema = z.object({
  id: idSchema,
  name: z.string(),
  slug: z.string(),
  icon: z.string().nullable(),
  parentId: idSchema.nullable(),
  productCount: z.int(),
});
export type Category = z.infer<typeof categorySchema>;

export const categoryListSchema = z.object({ items: z.array(categorySchema) });

export const createCategoryInput = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema.optional(),
  icon: z.string().trim().max(60).optional(),
  parentId: idSchema.nullable().optional(),
});
export type CreateCategoryInput = z.infer<typeof createCategoryInput>;

export const updateCategoryInput = createCategoryInput.partial();
export type UpdateCategoryInput = z.infer<typeof updateCategoryInput>;
