import { z } from "zod";
import { idSchema, isoDateTime, paginated, paginationQuery } from "./common.js";

const rating = z.int().min(1, "Choose a rating").max(5);
const comment = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((value) => value || undefined);

export const createReviewInput = z.object({ orderItemId: idSchema, rating, comment });
export type CreateReviewInput = z.input<typeof createReviewInput>;

export const updateReviewInput = z.object({ rating, comment });
export type UpdateReviewInput = z.input<typeof updateReviewInput>;

export const reviewListQuery = paginationQuery.extend({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const reviewSchema = z.object({
  id: idSchema,
  rating: z.int(),
  comment: z.string().nullable(),
  /** First name and last initial, e.g. "Rahim K." */
  authorName: z.string(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type Review = z.output<typeof reviewSchema>;

export const ratingSummarySchema = z
  .object({
    average: z.number().nullable(),
    count: z.int(),
  })
  .meta({ id: "RatingSummary" });
export type RatingSummary = z.infer<typeof ratingSummarySchema>;

export const productReviewsSchema = paginated(reviewSchema).extend({
  summary: ratingSummarySchema.extend({
    /** Count per star, index 0 = 1 star … index 4 = 5 stars. */
    distribution: z.array(z.int()).length(5),
  }),
});
export type ProductReviews = z.output<typeof productReviewsSchema>;

/** "Rahim Uddin Khan" → "Rahim K." */
export function reviewerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "Customer";
  const last = parts.length > 1 ? parts[parts.length - 1] : undefined;
  return last ? `${first} ${last[0]?.toUpperCase()}.` : first;
}
