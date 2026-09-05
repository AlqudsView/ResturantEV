import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  createTimedFetch,
  createTraceId,
  durationMs,
  writeStructuredLog
} from "@/lib/observability/logger";

export async function proxy(request: NextRequest) {
  const startedAt = performance.now();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const traceId = createTraceId(request.headers.get("x-request-id"));
  const route = request.nextUrl.pathname;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", traceId);
  requestHeaders.set("x-observed-route", route);
  requestHeaders.set("x-http-method", request.method);
  const hasAuthCookie = request.cookies
    .getAll()
    .some(({ name }) => name.startsWith("sb-") && name.includes("auth-token"));

  if (!url || !publishableKey) {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("x-request-id", traceId);
    return response;
  }

  let response = NextResponse.next({ request: { headers: requestHeaders } });

  const supabase = createServerClient(url, publishableKey, {
    global: {
      fetch: createTimedFetch({
        traceId,
        route,
        method: request.method
      })
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: requestHeaders } });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      }
    }
  });

  if (hasAuthCookie) {
    await supabase.auth.getClaims();
  }
  response.headers.set("x-request-id", traceId);
  writeStructuredLog({
    level: "info",
    type: "http_proxy",
    route,
    method: request.method,
    status: response.status,
    duration_ms: durationMs(startedAt),
    trace_id: traceId,
    auth_refresh: hasAuthCookie
  });
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|css|js|map|txt|xml|woff|woff2)$).*)"
  ]
};
