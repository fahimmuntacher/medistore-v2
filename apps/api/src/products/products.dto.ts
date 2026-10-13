import {
  createProductInput,
  presignedUploadSchema,
  presignImageInput,
  productDetailSchema,
  productListQuery,
  productListSchema,
  updateProductInput,
} from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class ProductListQueryDto extends createApiDto(productListQuery) {}
export class CreateProductDto extends createApiDto(createProductInput) {}
export class UpdateProductDto extends createApiDto(updateProductInput) {}
export class ProductListDto extends createApiDto(productListSchema) {}
export class ProductDetailDto extends createApiDto(productDetailSchema, { codec: true }) {}
export class PresignImageDto extends createApiDto(presignImageInput) {}
export class PresignedUploadDto extends createApiDto(presignedUploadSchema) {}
