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
  Query,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AllowAnonymous, Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { Roles, type UserSession } from "../auth/session";
import { StorageService } from "../storage/storage.service";
import {
  CreateProductDto,
  PresignedUploadDto,
  PresignImageDto,
  ProductDetailDto,
  ProductListDto,
  ProductListQueryDto,
  UpdateProductDto,
} from "./products.dto";
import { ProductsService } from "./products.service";

@ApiTags("products")
@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @AllowAnonymous()
  @ZodResponse({ status: 200, type: ProductListDto })
  list(@Query() query: ProductListQueryDto) {
    return this.products.list(query);
  }

  @Get(":slug")
  @AllowAnonymous()
  @ZodResponse({ status: 200, type: ProductDetailDto })
  get(@Param("slug") slug: string) {
    return this.products.getBySlug(slug);
  }
}

@ApiTags("seller")
@Roles(["seller"])
@Controller("seller/products")
export class SellerProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  @ZodResponse({ status: 200, type: ProductListDto })
  list(@Session() session: UserSession, @Query() query: ProductListQueryDto) {
    return this.products.list(query, { sellerId: session.user.id, includeInactive: true });
  }

  /** Presigned upload URL for a product image; attach the returned key on create/update. */
  @Post("images")
  @ZodResponse({ status: 201, type: PresignedUploadDto })
  presignImage(@Session() session: UserSession, @Body() body: PresignImageDto) {
    return this.storage.presignProductImage(session.user.id, body);
  }

  @Get(":id")
  @ZodResponse({ status: 200, type: ProductDetailDto })
  get(@Session() session: UserSession, @Param("id", ParseUUIDPipe) id: string) {
    return this.products.getOwned(session.user.id, id);
  }

  @Post()
  @ZodResponse({ status: 201, type: ProductDetailDto })
  create(@Session() session: UserSession, @Body() body: CreateProductDto) {
    return this.products.create(session.user.id, body);
  }

  @Patch(":id")
  @ZodResponse({ status: 200, type: ProductDetailDto })
  update(
    @Session() session: UserSession,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: UpdateProductDto,
  ) {
    return this.products.update(session.user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(@Session() session: UserSession, @Param("id", ParseUUIDPipe) id: string) {
    await this.products.remove(session.user.id, id);
  }
}
