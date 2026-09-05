import "server-only";

import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { getSupabaseConfig } from "@/lib/supabase/env";

async function getApplicationUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");

  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host") ?? headerStore.get("host");

  if (!host) return "http://localhost:3000";

  const protocol =
    headerStore.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");

  return `${protocol}://${host}`;
}

export async function sendPasswordSetupEmail(email: string) {
  const { url, publishableKey } = getSupabaseConfig();
  const authClient = createClient(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: "implicit",
      persistSession: false
    }
  });

  return authClient.auth.resetPasswordForEmail(email, {
    redirectTo: `${await getApplicationUrl()}/reset-password`
  });
}
