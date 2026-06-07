import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { ensureProfileForUser } from "@/lib/auth/profile-setup";
import { isAdminRole } from "@/lib/permissions/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/app";

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) return null;

  return ensureProfileForUser(supabase, user);
});

export async function requireProfile() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  return profile;
}

export async function requireAdminProfile() {
  const profile = await requireProfile();
  if (!isAdminRole(profile.role)) redirect("/unauthorized");
  return profile;
}

export async function requireEmployeeProfile() {
  const profile = await requireProfile();
  if (profile.role !== "employee") redirect("/unauthorized");
  return profile;
}

export function assertRole(role: UserRole, allowed: UserRole[]) {
  if (!allowed.includes(role)) {
    throw new Error("Unauthorized role.");
  }
}
