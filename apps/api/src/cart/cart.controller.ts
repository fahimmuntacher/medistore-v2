import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AllowAnonymous, Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import type { UserSession } from "../auth/session";
import { CartDto, CartLineDto, CartLinesDto, SetCartItemDto } from "./cart.dto";
import { CartService } from "./cart.service";

@ApiTags("cart")
@Controller("cart")
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  @ZodResponse({ status: 200, type: CartDto })
  get(@Session() session: UserSession) {
    return this.cart.get(session.user.id);
  }

  /** Prices a guest cart (kept in the browser) with current prices and stock. */
  @Post("preview")
  @HttpCode(200)
  @AllowAnonymous()
  @ZodResponse({ status: 200, type: CartDto })
  preview(@Body() body: CartLinesDto) {
    return this.cart.preview(body.items);
  }

  /** Merges a guest cart into the signed-in user's cart. */
  @Post("merge")
  @HttpCode(200)
  @ZodResponse({ status: 200, type: CartDto })
  merge(@Session() session: UserSession, @Body() body: CartLinesDto) {
    return this.cart.merge(session.user.id, body.items);
  }

  /** Adds to the quantity already in the cart. */
  @Post("items")
  @HttpCode(200)
  @ZodResponse({ status: 200, type: CartDto })
  add(@Session() session: UserSession, @Body() body: CartLineDto) {
    return this.cart.add(session.user.id, body);
  }

  @Put("items/:productId")
  @ZodResponse({ status: 200, type: CartDto })
  set(
    @Session() session: UserSession,
    @Param("productId", ParseUUIDPipe) productId: string,
    @Body() body: SetCartItemDto,
  ) {
    return this.cart.set(session.user.id, productId, body.quantity);
  }

  @Delete("items/:productId")
  @ZodResponse({ status: 200, type: CartDto })
  remove(@Session() session: UserSession, @Param("productId", ParseUUIDPipe) productId: string) {
    return this.cart.remove(session.user.id, productId);
  }

  @Delete()
  @HttpCode(204)
  async clear(@Session() session: UserSession) {
    await this.cart.clear(session.user.id);
  }
}
