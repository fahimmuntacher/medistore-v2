import {
  categoryListSchema,
  categorySchema,
  createCategoryInput,
  updateCategoryInput,
} from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class CreateCategoryDto extends createApiDto(createCategoryInput) {}
export class UpdateCategoryDto extends createApiDto(updateCategoryInput) {}
export class CategoryDto extends createApiDto(categorySchema) {}
export class CategoryListDto extends createApiDto(categoryListSchema) {}
