import { Module } from "@nestjs/common";
import { AddressesModule } from "../addresses/addresses.module";
import {
  AdminOrdersController,
  OrdersController,
  SellerOrdersController,
} from "./orders.controller";
import { OrdersService } from "./orders.service";
import {
  OrderPrescriptionController,
  PrescriptionReviewController,
} from "./prescriptions.controller";
import { PrescriptionsService } from "./prescriptions.service";

@Module({
  imports: [AddressesModule],
  controllers: [
    OrdersController,
    OrderPrescriptionController,
    SellerOrdersController,
    AdminOrdersController,
    PrescriptionReviewController,
  ],
  providers: [OrdersService, PrescriptionsService],
  exports: [OrdersService],
})
export class OrdersModule {}
