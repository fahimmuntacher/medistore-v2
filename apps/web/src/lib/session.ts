import "server-only";
import { type AppRole, DASHBOARD_HOME, isRole } from "@medistore/auth/roles";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: AppRole;
}

/** The signed-in user, or null. One API call per request (React `cache`). */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const cookieHeader = (await cookies()).toString();
  if (!cookieHeader.includes("medistore.session_token")) return null;

  const res = await fetch(`${apiUrl}/api/auth/get-session`, {
    headers: { cookie: cookieHeader },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { user?: Record<string, unknown> } | null;
  const user = body?.user;
  if (!user || typeof user.id !== "string") return null;
  return {
    id: user.id,
    name: String(user.name ?? ""),
    email: String(user.email ?? ""),
    image: typeof user.image === "string" ? user.image : null,
    role: isRole(user.role) ? user.role : "customer",
  };
});

/** Redirects to login (keeping the return path) or to the user's home if the role doesn't fit. */
export async function requireRole(
  roles: AppRole[] | "any",
  returnTo: string,
): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  if (roles !== "any" && !roles.includes(user.role)) redirect(DASHBOARD_HOME[user.role]);
  return user;
}
