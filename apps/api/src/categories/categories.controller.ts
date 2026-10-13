import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { Roles } from "../auth/session";
import {
  CategoryDto,
  CategoryListDto,
  CreateCategoryDto,
  UpdateCategoryDto,
} from "./categories.dto";
import { CategoriesService } from "./categories.service";

@ApiTags("categories")
@Controller("categories")
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @AllowAnonymous()
  @ZodResponse({ status: 200, type: CategoryListDto })
  async list() {
    return { items: await this.categories.list() };
  }

  @Post()
  @Roles(["admin"])
  @ZodResponse({ status: 201, type: CategoryDto })
  create(@Body() body: CreateCategoryDto) {
    return this.categories.create(body);
  }

  @Patch(":id")
  @Roles(["admin"])
  @ZodResponse({ status: 200, type: CategoryDto })
  update(@Param("id", ParseUUIDPipe) id: string, @Body() body: UpdateCategoryDto) {
    return this.categories.update(id, body);
  }

  @Delete(":id")
  @Roles(["admin"])
  @HttpCode(204)
  async remove(@Param("id", ParseUUIDPipe) id: string) {
    await this.categories.remove(id);
  }
}
