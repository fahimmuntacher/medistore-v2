import "server-only";
import { createApiClient } from "@medistore/api-client";
import { cookies } from "next/headers";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

/** Server-side client for public data. Safe to use in cached/ISR renders. */
export const publicApi = createApiClient({ baseUrl: apiUrl });

/**
 * Server-side client that forwards the visitor's cookies. Reading cookies makes
 * the route dynamic, so only use it behind auth.
 */
export async function userApi() {
  const cookieHeader = (await cookies()).toString();
  return createApiClient({
    baseUrl: apiUrl,
    headers: { cookie: cookieHeader },
    cache: "no-store",
  });
}
