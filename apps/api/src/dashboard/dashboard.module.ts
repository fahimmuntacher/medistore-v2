import { Module } from "@nestjs/common";
import { OrdersModule } from "../orders/orders.module";
import { AdminDashboardController, SellerDashboardController } from "./dashboard.controller";
import { DashboardService } from "./dashboard.service";

@Module({
  imports: [OrdersModule],
  controllers: [AdminDashboardController, SellerDashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
