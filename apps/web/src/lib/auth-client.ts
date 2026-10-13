"use client";

import { createMedistoreAuthClient } from "@medistore/auth/client";

export const authClient = createMedistoreAuthClient();

/** Only allow same-site relative return paths (prevents open redirects via ?next=). */
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  if (!next?.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
