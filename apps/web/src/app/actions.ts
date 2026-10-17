"use server";

import { updateTag } from "next/cache";
import { catalogTags } from "@/lib/catalog";
import { getSessionUser } from "@/lib/session";
import { SITE_TAG } from "@/lib/site";

/**
 * Expires the cached catalog (product pages, listings, categories) after a seller
 * or admin edit, so the next visit shows the change. Server actions are public
 * endpoints, so only staff may trigger it.
 */
export async function revalidateCatalog() {
  const user = await getSessionUser();
  if (!user || (user.role !== "seller" && user.role !== "admin")) return;
  updateTag(catalogTags.products);
  updateTag(catalogTags.categories);
}

/** Expires cached site settings and menus after an admin edit. */
export async function revalidateSite() {
  const user = await getSessionUser();
  if (user?.role !== "admin") return;
  updateTag(SITE_TAG);
}
