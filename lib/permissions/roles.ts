import type { UserRole } from "@/types/app";

export const adminRoles: UserRole[] = [
  "platform_owner",
  "org_owner",
  "admin",
  "branch_manager"
];

export function isAdminRole(role: UserRole | null | undefined) {
  return Boolean(role && adminRoles.includes(role));
}

export function canViewEmployeeResults(role: UserRole | null | undefined) {
  return role === "platform_owner" || role === "org_owner" || role === "admin" || role === "branch_manager";
}

export function roleHome(role: UserRole | null | undefined) {
  if (role === "employee") return "/employee";
  if (isAdminRole(role)) return "/admin/dashboard";
  return "/login";
}
