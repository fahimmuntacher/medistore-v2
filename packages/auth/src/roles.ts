import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

// Shared by the server (admin plugin) and the client (adminClient), so both
// agree on which roles exist and what each may do.

export const statement = {
  ...defaultStatements,
  category: ["create", "update", "delete"],
  product: ["create", "update", "delete"],
  seller: ["review"],
  prescription: ["review"],
} as const;

export const ac = createAccessControl(statement);

export const roles = {
  customer: ac.newRole({}),
  seller: ac.newRole({ product: ["create", "update", "delete"] }),
  pharmacist: ac.newRole({ prescription: ["review"] }),
  admin: ac.newRole({
    ...adminAc.statements,
    category: ["create", "update", "delete"],
    product: ["create", "update", "delete"],
    seller: ["review"],
    prescription: ["review"],
  }),
};

export type AppRole = keyof typeof roles;

export const DASHBOARD_HOME: Record<AppRole, string> = {
  customer: "/account",
  seller: "/dashboard/seller/products",
  // The prescription review queue arrives in Phase 4.
  pharmacist: "/account",
  admin: "/dashboard/admin/categories",
};

export function isRole(value: unknown): value is AppRole {
  return typeof value === "string" && value in roles;
}
