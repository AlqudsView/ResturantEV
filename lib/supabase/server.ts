import "server-only";

import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import {
  createTimedFetch,
  createTraceId,
  routeFromHeaders
} from "@/lib/observability/logger";
import { getSupabaseConfig } from "@/lib/supabase/env";

export async function createSupabaseServerClient() {
  const { url, publishableKey } = getSupabaseConfig();
  const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
  const traceId = createTraceId(requestHeaders.get("x-request-id"));
  const route = routeFromHeaders(requestHeaders, "server-component");

  return createServerClient(url, publishableKey, {
    global: {
      fetch: createTimedFetch({
        traceId,
        route,
        method: requestHeaders.get("x-http-method") ?? "SERVER"
      })
    },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server components cannot always write cookies; middleware refreshes them.
        }
      }
    }
  });
}
