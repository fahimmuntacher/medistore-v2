import { Module } from "@nestjs/common";
import { ProductsModule } from "../products/products.module";
import { ReaderService } from "./reader.service";
import { ScansController } from "./scans.controller";
import { ScansService } from "./scans.service";

@Module({
  imports: [ProductsModule],
  controllers: [ScansController],
  providers: [ScansService, ReaderService],
})
export class ScansModule {}
