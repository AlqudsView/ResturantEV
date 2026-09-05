import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";
import { headers } from "next/headers";
import {
  createTraceId,
  durationMs,
  routeFromHeaders,
  type TimingContext,
  writeStructuredLog
} from "@/lib/observability/logger";

type ActionContext = TimingContext & {
  actionName: string;
};

const actionContext = new AsyncLocalStorage<ActionContext>();

function nextControlFlowStatus(error: unknown) {
  if (!error || typeof error !== "object" || !("digest" in error)) return null;

  const digest = String(error.digest);
  if (digest.startsWith("NEXT_REDIRECT")) {
    const status = Number(digest.split(";")[3]);
    return Number.isFinite(status) ? status : 303;
  }

  if (digest.startsWith("NEXT_HTTP_ERROR_FALLBACK")) {
    const status = Number(digest.split(";")[1]);
    return Number.isFinite(status) ? status : 500;
  }

  return null;
}

export function getActiveTimingContext(): TimingContext {
  const context = actionContext.getStore();
  return (
    context ?? {
      traceId: crypto.randomUUID(),
      route: "background",
      method: "SERVER"
    }
  );
}

export async function withServerActionTiming<T>(
  actionName: string,
  operation: () => Promise<T>
): Promise<T> {
  const headerStore = await headers();
  const context: ActionContext = {
    actionName,
    traceId: createTraceId(headerStore.get("x-request-id")),
    route: routeFromHeaders(headerStore, `server-action:${actionName}`),
    method: "POST"
  };

  return actionContext.run(context, async () => {
    const startedAt = performance.now();

    try {
      const result = await operation();
      writeStructuredLog({
        level: "info",
        type: "api_request",
        route: context.route,
        action: actionName,
        method: context.method,
        status: 200,
        duration_ms: durationMs(startedAt),
        trace_id: context.traceId
      });
      return result;
    } catch (error) {
      const controlFlowStatus = nextControlFlowStatus(error);
      writeStructuredLog({
        level: controlFlowStatus && controlFlowStatus < 400 ? "info" : "error",
        type: "api_request",
        route: context.route,
        action: actionName,
        method: context.method,
        status: controlFlowStatus ?? 500,
        duration_ms: durationMs(startedAt),
        trace_id: context.traceId,
        ...(controlFlowStatus
          ? {}
          : {
              error_name: error instanceof Error ? error.name : "UnknownError"
            })
      });
      throw error;
    }
  });
}
