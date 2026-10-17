import {
  menuInput,
  menuItemInput,
  menuItemSchema,
  menuListSchema,
  menuSchema,
  siteSettingsSchema,
  updateMenuInput,
  updateMenuItemInput,
} from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class SiteSettingsDto extends createApiDto(siteSettingsSchema) {}
export class MenuInputDto extends createApiDto(menuInput) {}
export class UpdateMenuDto extends createApiDto(updateMenuInput) {}
export class MenuItemInputDto extends createApiDto(menuItemInput) {}
export class UpdateMenuItemDto extends createApiDto(updateMenuItemInput) {}
export class MenuDto extends createApiDto(menuSchema) {}
export class MenuItemDto extends createApiDto(menuItemSchema) {}
export class MenuListDto extends createApiDto(menuListSchema) {}
