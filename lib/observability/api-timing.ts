import type { NextRequest } from "next/server";
import {
  createTraceId,
  durationMs,
  writeStructuredLog
} from "@/lib/observability/logger";

type ApiHandler<TContext> = (
  request: NextRequest,
  context: TContext
) => Promise<Response>;

export function withApiTiming<TContext>(
  route: string,
  handler: ApiHandler<TContext>
): ApiHandler<TContext> {
  return async (request, context) => {
    const startedAt = performance.now();
    const traceId = createTraceId(request.headers.get("x-request-id"));

    try {
      const response = await handler(request, context);
      const responseHeaders = new Headers(response.headers);
      responseHeaders.set("x-request-id", traceId);
      writeStructuredLog({
        level: response.ok ? "info" : "error",
        type: "api_request",
        route,
        method: request.method,
        status: response.status,
        duration_ms: durationMs(startedAt),
        trace_id: traceId
      });
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders
      });
    } catch (error) {
      writeStructuredLog({
        level: "error",
        type: "api_request",
        route,
        method: request.method,
        status: 500,
        duration_ms: durationMs(startedAt),
        trace_id: traceId,
        error_name: error instanceof Error ? error.name : "UnknownError"
      });
      throw error;
    }
  };
}
