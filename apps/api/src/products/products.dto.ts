import {
  adminBulkProductsInput,
  adminBulkProductsResultSchema,
  adminProductImportQuery,
  adminProductListQuery,
  adminProductListSchema,
  createProductInput,
  presignedUploadSchema,
  presignImageInput,
  productDetailSchema,
  productImportResponseSchema,
  productListQuery,
  productListSchema,
  updateProductInput,
} from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class ProductListQueryDto extends createApiDto(productListQuery) {}
export class AdminProductListQueryDto extends createApiDto(adminProductListQuery) {}
export class AdminProductImportQueryDto extends createApiDto(adminProductImportQuery) {}
export class CreateProductDto extends createApiDto(createProductInput) {}
export class UpdateProductDto extends createApiDto(updateProductInput) {}
export class ProductListDto extends createApiDto(productListSchema) {}
export class AdminProductListDto extends createApiDto(adminProductListSchema) {}
export class AdminBulkProductsDto extends createApiDto(adminBulkProductsInput) {}
export class AdminBulkProductsResultDto extends createApiDto(adminBulkProductsResultSchema) {}
export class ProductImportResponseDto extends createApiDto(productImportResponseSchema) {}
export class ProductDetailDto extends createApiDto(productDetailSchema, { codec: true }) {}
export class PresignImageDto extends createApiDto(presignImageInput) {}
export class PresignedUploadDto extends createApiDto(presignedUploadSchema) {}
