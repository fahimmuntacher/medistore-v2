import {
  sellerApplicationInput,
  sellerListQuery,
  sellerListSchema,
  sellerProfileSchema,
} from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class SellerApplicationDto extends createApiDto(sellerApplicationInput) {}
export class SellerListQueryDto extends createApiDto(sellerListQuery) {}
export class SellerProfileDto extends createApiDto(sellerProfileSchema, { codec: true }) {}
export class SellerListDto extends createApiDto(sellerListSchema, { codec: true }) {}
