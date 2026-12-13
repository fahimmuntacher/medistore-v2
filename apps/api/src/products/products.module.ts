import { Module } from "@nestjs/common";
import { AdminProductImportController } from "./admin-product-import.controller";
import { AdminProductsController } from "./admin-products.controller";
import { ProductsController, SellerProductsController } from "./products.controller";
import { ProductsService } from "./products.service";

@Module({
  controllers: [
    ProductsController,
    SellerProductsController,
    AdminProductsController,
    AdminProductImportController,
  ],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
