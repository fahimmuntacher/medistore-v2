import {
  DEFAULT_SITE_SETTINGS,
  type SiteSettings,
  siteSettingsSchema,
} from "@medistore/validators";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

const KEY = "site";

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Stored settings over the defaults; a stored value that no longer parses falls back to them. */
  async get(): Promise<SiteSettings> {
    const row = await this.prisma.siteSetting.findUnique({ where: { key: KEY } });
    if (!row) return DEFAULT_SITE_SETTINGS;
    const stored = row.value as Partial<SiteSettings>;
    const parsed = siteSettingsSchema.safeParse({
      ...DEFAULT_SITE_SETTINGS,
      ...stored,
      shipping: { ...DEFAULT_SITE_SETTINGS.shipping, ...stored.shipping },
    });
    return parsed.success ? parsed.data : DEFAULT_SITE_SETTINGS;
  }

  async update(settings: SiteSettings): Promise<SiteSettings> {
    await this.prisma.siteSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, value: settings },
      update: { value: settings },
    });
    return settings;
  }
}
