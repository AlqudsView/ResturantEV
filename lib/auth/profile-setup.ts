import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Profile, UserRole } from "@/types/app";

export async function ensureProfileForUser(
  supabase: SupabaseClient,
  user: User
): Promise<Profile | null> {
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id, organization_id, full_name, role, active")
    .eq("id", user.id)
    .eq("active", true)
    .maybeSingle();

  if (existingProfile) {
    return existingProfile as Profile;
  }

  const metadata = user.user_metadata ?? {};
  if (metadata.signup_type !== "restaurant_owner") {
    return null;
  }

  const companyName =
    typeof metadata.company_name === "string"
      ? metadata.company_name
      : "مطعم جديد";
  const fullName =
    typeof metadata.full_name === "string" ? metadata.full_name : user.email ?? "مالك المطعم";

  const { error } = await supabase.rpc("complete_owner_signup", {
    p_company_name: companyName,
    p_full_name: fullName
  });

  if (error) {
    throw new Error(error.message);
  }

  const { data: createdProfile } = await supabase
    .from("profiles")
    .select("id, organization_id, full_name, role, active")
    .eq("id", user.id)
    .eq("active", true)
    .single();

  return (createdProfile as (Profile & { role: UserRole }) | null) ?? null;
}
