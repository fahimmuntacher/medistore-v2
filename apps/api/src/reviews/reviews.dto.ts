import {
  createReviewInput,
  productReviewsSchema,
  reviewListQuery,
  reviewSchema,
  updateReviewInput,
} from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class CreateReviewDto extends createApiDto(createReviewInput) {}
export class UpdateReviewDto extends createApiDto(updateReviewInput) {}
export class ReviewListQueryDto extends createApiDto(reviewListQuery) {}
export class ReviewDto extends createApiDto(reviewSchema, { codec: true }) {}
export class ProductReviewsDto extends createApiDto(productReviewsSchema, { codec: true }) {}
