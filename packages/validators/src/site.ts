import { z } from "zod";
import { shippingSettingsSchema } from "./cart.js";
import { idSchema, roleSchema } from "./common.js";

// ─── Settings ────────────────────────────────────────────────────────────────

const optionalText = (max: number) => z.string().trim().max(max).nullable();

export const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(60),
  tagline: optionalText(160),
  supportEmail: z.email().trim().nullable(),
  supportPhone: optionalText(30),
  address: optionalText(300),
  shipping: shippingSettingsSchema,
});
export type SiteSettings = z.infer<typeof siteSettingsSchema>;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: "MediStore",
  tagline: "Genuine medicines, delivered",
  supportEmail: null,
  supportPhone: null,
  address: null,
  shipping: { flatMinor: 6000, freeOverMinor: 100000 },
};

// ─── Menus ───────────────────────────────────────────────────────────────────

export const MENU_POSITIONS = ["header", "footer"] as const;
export const menuPositionSchema = z.enum(MENU_POSITIONS);
export type MenuPosition = z.infer<typeof menuPositionSchema>;

/** A same-site path ("/shop?rx=false") or an absolute http(s) URL. */
export const menuUrlSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (value) =>
      (value.startsWith("/") && !value.startsWith("//")) || /^https?:\/\/[^\s]+$/.test(value),
    "Use a path starting with / or a full http(s) URL",
  );

export const menuItemInput = z.object({
  label: z.string().trim().min(1).max(60),
  url: menuUrlSchema,
  sortOrder: z.int().min(0).max(1000).default(0),
  /** Empty: shown to everyone, including guests. */
  allowedRoles: z.array(roleSchema).max(4).default([]),
});
export type MenuItemInput = z.input<typeof menuItemInput>;

export const updateMenuItemInput = z.object({
  label: menuItemInput.shape.label.optional(),
  url: menuUrlSchema.optional(),
  sortOrder: z.int().min(0).max(1000).optional(),
  allowedRoles: z.array(roleSchema).max(4).optional(),
});

export const menuInput = z.object({
  name: z.string().trim().min(1).max(60),
  position: menuPositionSchema,
  sortOrder: z.int().min(0).max(1000).default(0),
});
export type MenuInput = z.input<typeof menuInput>;

export const updateMenuInput = z.object({
  name: menuInput.shape.name.optional(),
  position: menuPositionSchema.optional(),
  sortOrder: z.int().min(0).max(1000).optional(),
});

export const menuItemSchema = z.object({
  id: idSchema,
  label: z.string(),
  url: z.string(),
  sortOrder: z.int(),
  allowedRoles: z.array(roleSchema),
});
export type MenuItem = z.infer<typeof menuItemSchema>;

export const menuSchema = z.object({
  id: idSchema,
  name: z.string(),
  position: menuPositionSchema,
  sortOrder: z.int(),
  items: z.array(menuItemSchema),
});
export type Menu = z.infer<typeof menuSchema>;

export const menuListSchema = z.object({ items: z.array(menuSchema) });
