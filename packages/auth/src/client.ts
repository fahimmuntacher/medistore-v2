import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ac, roles } from "./roles.js";

export * from "./roles.js";

/**
 * Browser auth client. With no `baseURL` it talks to the current origin, which
 * the web app proxies to the API (`/api/auth/*`).
 */
export function createMedistoreAuthClient(baseURL?: string) {
  return createAuthClient({
    ...(baseURL ? { baseURL } : {}),
    basePath: "/api/auth",
    plugins: [adminClient({ ac, roles })],
  });
}

export type MedistoreAuthClient = ReturnType<typeof createMedistoreAuthClient>;
