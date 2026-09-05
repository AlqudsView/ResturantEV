import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { ensureProfileForUser } from "@/lib/auth/profile-setup";
import { isAdminRole } from "@/lib/permissions/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/app";

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createSupabaseServerClient();

  // Fast path: the JWT is already verified by the proxy, so read the user id from the
  // local claims (no network) and load the profile directly. This avoids an
  // auth.getUser() round-trip on every authenticated page.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId =
    typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  if (userId) {
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("id, organization_id, full_name, role, active")
      .eq("id", userId)
      .eq("active", true)
      .maybeSingle();

    if (existingProfile) return existingProfile as Profile;
  }

  // Fallback (e.g. first owner login that still needs profile bootstrap): full user.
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
