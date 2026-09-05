import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createTimedFetch } from "@/lib/observability/logger";
import { getActiveTimingContext } from "@/lib/observability/server-timing";
import { getSupabaseConfig } from "@/lib/supabase/env";

const globalForSupabase = globalThis as typeof globalThis & {
  supabaseAdminClient?: SupabaseClient;
};

export function hasSupabaseServiceRole() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function createSupabaseAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY.");
  }

  const { url } = getSupabaseConfig();

  if (!globalForSupabase.supabaseAdminClient) {
    globalForSupabase.supabaseAdminClient = createClient(url, serviceRoleKey, {
      global: {
        fetch: createTimedFetch(getActiveTimingContext)
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }

  return globalForSupabase.supabaseAdminClient;
}
