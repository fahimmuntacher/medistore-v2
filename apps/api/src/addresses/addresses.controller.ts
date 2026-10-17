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
import { Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import type { UserSession } from "../auth/session";
import { AddressDto, AddressInputDto, AddressListDto } from "./addresses.dto";
import { AddressesService } from "./addresses.service";

@ApiTags("addresses")
@Controller("addresses")
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @Get()
  @ZodResponse({ status: 200, type: AddressListDto })
  async list(@Session() session: UserSession) {
    return { items: await this.addresses.list(session.user.id) };
  }

  @Post()
  @ZodResponse({ status: 201, type: AddressDto })
  create(@Session() session: UserSession, @Body() body: AddressInputDto) {
    return this.addresses.create(session.user.id, body);
  }

  /** Replaces the address. `isDefault: false` leaves the default as it is. */
  @Put(":id")
  @ZodResponse({ status: 200, type: AddressDto })
  update(
    @Session() session: UserSession,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: AddressInputDto,
  ) {
    return this.addresses.update(session.user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(@Session() session: UserSession, @Param("id", ParseUUIDPipe) id: string) {
    await this.addresses.remove(session.user.id, id);
  }
}
