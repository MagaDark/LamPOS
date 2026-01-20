import { SetMetadata } from "@nestjs/common";

export const ROLES_KEY = "roles";
export type UserRole = "OWNER" | "MANAGER" | "CASHIER" | "BARISTA" | "KITCHEN";

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
