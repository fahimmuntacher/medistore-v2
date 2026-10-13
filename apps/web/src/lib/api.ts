import { createApiClient } from "@medistore/api-client";

/**
 * API client for the browser: requests go to the same origin and Next rewrites
 * `/api/*` to the Nest API, so the session cookie is sent automatically.
 */
export const api = createApiClient({ baseUrl: "", credentials: "same-origin" });

/** Turns an openapi-fetch error body into a user-facing message. */
export function apiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(", ");
  }
  return fallback;
}
