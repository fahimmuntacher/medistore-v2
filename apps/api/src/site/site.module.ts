import { Global, Module } from "@nestjs/common";
import { MenusService } from "./menus.service";
import { SettingsService } from "./settings.service";
import { AdminSiteController, SiteController } from "./site.controller";

// Global so the cart and orders can read the shipping settings.
@Global()
@Module({
  controllers: [SiteController, AdminSiteController],
  providers: [SettingsService, MenusService],
  exports: [SettingsService],
})
export class SiteModule {}
