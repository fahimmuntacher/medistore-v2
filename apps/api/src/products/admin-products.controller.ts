import { Body, Controller, Get, Patch, Query } from "@nestjs/common";
import { ApiQuery, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { Roles } from "../auth/session";
import {
  AdminBulkProductsDto,
  AdminBulkProductsResultDto,
  AdminProductListDto,
  AdminProductListQueryDto,
} from "./products.dto";
import { ProductsService } from "./products.service";

@ApiTags("admin-products")
@Roles(["admin"])
@Controller("admin/products")
export class AdminProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiQuery({ name: "q", required: false, type: String })
  @ApiQuery({ name: "category", required: false, type: String })
  @ApiQuery({ name: "status", required: false, enum: ["active", "inactive", "all"] })
  @ApiQuery({ name: "inStock", required: false, type: Boolean })
  @ApiQuery({ name: "page", required: false, type: Number, example: 1 })
  @ApiQuery({ name: "limit", required: false, type: Number, example: 20 })
  @ZodResponse({ status: 200, type: AdminProductListDto })
  list(@Query() query: AdminProductListQueryDto) {
    return this.products.adminList(query);
  }

  @Patch("bulk")
  @ZodResponse({ status: 200, type: AdminBulkProductsResultDto })
  bulk(@Body() body: AdminBulkProductsDto) {
    return this.products.adminBulkUpdate(body);
  }
}
