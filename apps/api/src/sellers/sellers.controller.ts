import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { Roles, type UserSession } from "../auth/session";
import {
  SellerApplicationDto,
  SellerListDto,
  SellerListQueryDto,
  SellerProfileDto,
} from "./sellers.dto";
import { SellersService } from "./sellers.service";

@ApiTags("sellers")
@Controller("sellers")
export class SellersController {
  constructor(private readonly sellers: SellersService) {}

  @Post("apply")
  @ZodResponse({ status: 201, type: SellerProfileDto })
  apply(@Session() session: UserSession, @Body() body: SellerApplicationDto) {
    return this.sellers.apply(session.user.id, String(session.user.role), body);
  }

  @Get("me")
  @ZodResponse({ status: 200, type: SellerProfileDto })
  mine(@Session() session: UserSession) {
    return this.sellers.mine(session.user.id);
  }
}

@ApiTags("admin")
@Roles(["admin"])
@Controller("admin/sellers")
export class AdminSellersController {
  constructor(private readonly sellers: SellersService) {}

  @Get()
  @ZodResponse({ status: 200, type: SellerListDto })
  async list(@Query() query: SellerListQueryDto) {
    return { items: await this.sellers.list(query.status) };
  }

  @Post(":id/approve")
  @ZodResponse({ status: 200, type: SellerProfileDto })
  approve(@Param("id", ParseUUIDPipe) id: string) {
    return this.sellers.review(id, "approved");
  }

  @Post(":id/reject")
  @ZodResponse({ status: 200, type: SellerProfileDto })
  reject(@Param("id", ParseUUIDPipe) id: string) {
    return this.sellers.review(id, "rejected");
  }
}
