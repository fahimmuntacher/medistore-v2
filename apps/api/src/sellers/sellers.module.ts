import { Module } from "@nestjs/common";
import { AdminSellersController, SellersController } from "./sellers.controller";
import { SellersService } from "./sellers.service";

@Module({
  controllers: [SellersController, AdminSellersController],
  providers: [SellersService],
})
export class SellersModule {}
