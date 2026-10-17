import { Module } from "@nestjs/common";
import { AddressesModule } from "../addresses/addresses.module";
import {
  AdminOrdersController,
  OrdersController,
  SellerOrdersController,
} from "./orders.controller";
import { OrdersService } from "./orders.service";

@Module({
  imports: [AddressesModule],
  controllers: [OrdersController, SellerOrdersController, AdminOrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
