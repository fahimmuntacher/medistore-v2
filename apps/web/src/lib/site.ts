import "server-only";
import { DEFAULT_SITE_SETTINGS } from "@medistore/validators";
import { publicApi } from "./api-server";
import type { Menu, SiteSettings } from "./types";

// Site settings and menus change rarely; admin edits call `revalidateSite`.

const REVALIDATE_SECONDS = 600;
export const SITE_TAG = "site";

export async function getSiteSettings(): Promise<SiteSettings> {
  const { data } = await publicApi.GET("/api/v1/settings", {
    next: { revalidate: REVALIDATE_SECONDS, tags: [SITE_TAG] },
  });
  return data ?? DEFAULT_SITE_SETTINGS;
}

export async function getMenus(position: Menu["position"]): Promise<Menu[]> {
  const { data } = await publicApi.GET("/api/v1/menus", {
    next: { revalidate: REVALIDATE_SECONDS, tags: [SITE_TAG] },
  });
  return (data?.items ?? []).filter((menu) => menu.position === position);
}
