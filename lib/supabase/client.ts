"use client";

import { createBrowserClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/lib/supabase/env";

let passwordSetupClient: SupabaseClient | undefined;

export function createSupabaseBrowserClient() {
  const { url, publishableKey } = getSupabaseConfig();
  return createBrowserClient(url, publishableKey);
}

export function createSupabasePasswordSetupClient() {
  if (passwordSetupClient) return passwordSetupClient;

  const { url, publishableKey } = getSupabaseConfig();
  passwordSetupClient = createClient(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: true,
      flowType: "implicit",
      persistSession: false
    }
  });

  return passwordSetupClient;
}
