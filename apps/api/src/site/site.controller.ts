import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AllowAnonymous } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { Roles } from "../auth/session";
import { MenusService } from "./menus.service";
import { SettingsService } from "./settings.service";
import {
  MenuDto,
  MenuInputDto,
  MenuItemDto,
  MenuItemInputDto,
  MenuListDto,
  SiteSettingsDto,
  UpdateMenuDto,
  UpdateMenuItemDto,
} from "./site.dto";

@ApiTags("site")
@Controller()
export class SiteController {
  constructor(
    private readonly settings: SettingsService,
    private readonly menus: MenusService,
  ) {}

  @Get("settings")
  @AllowAnonymous()
  @ZodResponse({ status: 200, type: SiteSettingsDto })
  getSettings() {
    return this.settings.get();
  }

  /** Every menu with every item; the web filters items by the viewer's role. */
  @Get("menus")
  @AllowAnonymous()
  @ZodResponse({ status: 200, type: MenuListDto })
  async listMenus() {
    return { items: await this.menus.list() };
  }
}

@ApiTags("admin")
@Roles(["admin"])
@Controller("admin")
export class AdminSiteController {
  constructor(
    private readonly settings: SettingsService,
    private readonly menus: MenusService,
  ) {}

  @Put("settings")
  @ZodResponse({ status: 200, type: SiteSettingsDto })
  updateSettings(@Body() body: SiteSettingsDto) {
    return this.settings.update(body);
  }

  @Post("menus")
  @ZodResponse({ status: 201, type: MenuDto })
  createMenu(@Body() body: MenuInputDto) {
    return this.menus.create(body);
  }

  @Patch("menus/:id")
  @ZodResponse({ status: 200, type: MenuDto })
  updateMenu(@Param("id", ParseUUIDPipe) id: string, @Body() body: UpdateMenuDto) {
    return this.menus.update(id, body);
  }

  @Delete("menus/:id")
  @HttpCode(204)
  async removeMenu(@Param("id", ParseUUIDPipe) id: string) {
    await this.menus.remove(id);
  }

  @Post("menus/:id/items")
  @ZodResponse({ status: 201, type: MenuItemDto })
  addItem(@Param("id", ParseUUIDPipe) id: string, @Body() body: MenuItemInputDto) {
    return this.menus.addItem(id, body);
  }

  @Patch("menu-items/:id")
  @ZodResponse({ status: 200, type: MenuItemDto })
  updateItem(@Param("id", ParseUUIDPipe) id: string, @Body() body: UpdateMenuItemDto) {
    return this.menus.updateItem(id, body);
  }

  @Delete("menu-items/:id")
  @HttpCode(204)
  async removeItem(@Param("id", ParseUUIDPipe) id: string) {
    await this.menus.removeItem(id);
  }
}
