import type { AppRole } from "@medistore/auth";
import { Roles as BaseRoles, type UserSession } from "@thallesp/nestjs-better-auth";

export type { UserSession };

/** `@Roles()` restricted to the roles MediStore defines. */
export const Roles = (roles: AppRole[]) => BaseRoles(roles);
