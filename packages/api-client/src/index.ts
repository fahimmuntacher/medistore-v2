import createClient, { type ClientOptions } from "openapi-fetch";
import type { paths } from "./schema";

export type { components, operations, paths } from "./schema";

/**
 * Typed client for the MediStore API. Types come from `schema.d.ts`, which is
 * generated from the Nest OpenAPI document (`pnpm api:client`).
 *
 * In the browser pass `baseUrl: ""` (requests go through the Next.js `/api` rewrite);
 * on the server pass the API origin, e.g. `process.env.API_URL`.
 */
export function createApiClient(options: ClientOptions = {}) {
  return createClient<paths>(options);
}

export type ApiClient = ReturnType<typeof createApiClient>;
