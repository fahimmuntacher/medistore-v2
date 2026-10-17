import { adminOverviewSchema, overviewQuery, sellerOverviewSchema } from "@medistore/validators";
import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { Roles, type UserSession } from "../auth/session";
import { createApiDto } from "../common/zod-dto";
import { DashboardService } from "./dashboard.service";

class OverviewQueryDto extends createApiDto(overviewQuery) {}
class AdminOverviewDto extends createApiDto(adminOverviewSchema, { codec: true }) {}
class SellerOverviewDto extends createApiDto(sellerOverviewSchema) {}

@ApiTags("admin")
@Roles(["admin"])
@Controller("admin/overview")
export class AdminDashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @ZodResponse({ status: 200, type: AdminOverviewDto })
  get(@Query() query: OverviewQueryDto) {
    return this.dashboard.admin(query.days);
  }
}

@ApiTags("seller")
@Roles(["seller"])
@Controller("seller/overview")
export class SellerDashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @ZodResponse({ status: 200, type: SellerOverviewDto })
  get(@Session() session: UserSession, @Query() query: OverviewQueryDto) {
    return this.dashboard.seller(session.user.id, query.days);
  }
}
