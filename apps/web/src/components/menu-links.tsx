"use client";

import { isRole } from "@medistore/auth/roles";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import type { MenuItem } from "@/lib/types";

/**
 * Menu items the viewer may see. Items without roles are for everyone; the rest
 * appear once the session has loaded, so public pages can stay static.
 */
export function MenuLinks({ items, className }: { items: MenuItem[]; className?: string }) {
  const { data } = authClient.useSession();
  const role = data && isRole(data.user.role) ? data.user.role : null;
  const visible = items.filter(
    (item) => item.allowedRoles.length === 0 || (role !== null && item.allowedRoles.includes(role)),
  );

  return visible.map((item) =>
    item.url.startsWith("/") ? (
      <Link key={item.id} href={item.url} className={className}>
        {item.label}
      </Link>
    ) : (
      <a key={item.id} href={item.url} className={className} target="_blank" rel="noreferrer">
        {item.label}
      </a>
    ),
  );
}
