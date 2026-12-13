import {
  BadRequestException,
  Controller,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { Roles } from "../auth/session";
import { AdminProductImportQueryDto, ProductImportResponseDto } from "./products.dto";
import { ProductsService } from "./products.service";

@ApiTags("admin-products")
@Roles(["admin"])
@Controller("admin/products")
export class AdminProductImportController {
  constructor(private readonly products: ProductsService) {}

  @Post("import")
  @UseInterceptors(FileInterceptor("file", { limits: { files: 1, fileSize: 5 * 1024 * 1024 } }))
  @ApiConsumes("multipart/form-data")
  @ZodResponse({ status: 200, type: ProductImportResponseDto })
  async import(
    @Query() query: AdminProductImportQueryDto,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    if (!file) throw new BadRequestException("CSV file is required");
    return this.products.importProducts(file.buffer.toString("utf8"), query.sellerId, query.dryRun);
  }
}
