import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { Roles, type UserSession } from "../auth/session";
import {
  CancelOrderDto,
  OrderDto,
  OrderListDto,
  OrderListQueryDto,
  PlaceOrderDto,
  SellerOrderDto,
  SellerOrderListDto,
  SellerOrderListQueryDto,
  UpdateFulfillmentDto,
} from "./orders.dto";
import { OrdersService } from "./orders.service";

@ApiTags("orders")
@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** Places a cash-on-delivery order for everything in the cart. */
  @Post()
  @ZodResponse({ status: 201, type: OrderDto })
  place(@Session() session: UserSession, @Body() body: PlaceOrderDto) {
    return this.orders.place(session.user.id, body);
  }

  @Get()
  @ZodResponse({ status: 200, type: OrderListDto })
  list(@Session() session: UserSession, @Query() query: OrderListQueryDto) {
    return this.orders.listForCustomer(session.user.id, query);
  }

  @Get(":number")
  @ZodResponse({ status: 200, type: OrderDto })
  get(@Session() session: UserSession, @Param("number") number: string) {
    return this.orders.getForCustomer(session.user.id, number);
  }

  @Post(":number/cancel")
  @HttpCode(200)
  @ZodResponse({ status: 200, type: OrderDto })
  cancel(
    @Session() session: UserSession,
    @Param("number") number: string,
    @Body() body: CancelOrderDto,
  ) {
    return this.orders.cancelByCustomer(session.user.id, number, body.reason);
  }
}

@ApiTags("seller")
@Roles(["seller"])
@Controller("seller")
export class SellerOrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** Orders containing the seller's items, showing only those items. */
  @Get("orders")
  @ZodResponse({ status: 200, type: SellerOrderListDto })
  list(@Session() session: UserSession, @Query() query: SellerOrderListQueryDto) {
    return this.orders.listForSeller(session.user.id, query);
  }

  @Patch("order-items/:id")
  @ZodResponse({ status: 200, type: SellerOrderDto })
  move(
    @Session() session: UserSession,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: UpdateFulfillmentDto,
  ) {
    return this.orders.moveItemAsSeller(session.user.id, id, body.status);
  }
}

@ApiTags("admin")
@Roles(["admin"])
@Controller("admin")
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get("orders")
  @ZodResponse({ status: 200, type: OrderListDto })
  list(@Query() query: OrderListQueryDto) {
    return this.orders.listAll(query);
  }

  @Get("orders/:number")
  @ZodResponse({ status: 200, type: OrderDto })
  get(@Param("number") number: string) {
    return this.orders.getAny(number);
  }

  @Post("orders/:number/cancel")
  @HttpCode(200)
  @ZodResponse({ status: 200, type: OrderDto })
  cancel(@Param("number") number: string, @Body() body: CancelOrderDto) {
    return this.orders.cancelByAdmin(number, body.reason);
  }

  /** Moves any seller's item, e.g. when support steps in. */
  @Patch("order-items/:id")
  @ZodResponse({ status: 200, type: OrderDto })
  move(@Param("id", ParseUUIDPipe) id: string, @Body() body: UpdateFulfillmentDto) {
    return this.orders.moveItemAsAdmin(id, body.status);
  }
}
