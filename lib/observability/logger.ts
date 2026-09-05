export type TimingContext = {
  traceId: string;
  route: string;
  method: string;
};

type LogLevel = "info" | "warn" | "error";

type StructuredLog = {
  level: LogLevel;
  type: string;
  timestamp?: string;
  [key: string]: unknown;
};

const defaultSlowDependencyMs = 500;

function slowDependencyThreshold() {
  const configured = Number(process.env.OBSERVABILITY_SLOW_DEPENDENCY_MS);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : defaultSlowDependencyMs;
}

export function durationMs(startedAt: number) {
  return Math.round((performance.now() - startedAt) * 100) / 100;
}

export function createTraceId(existing?: string | null) {
  return existing?.trim() || crypto.randomUUID();
}

export function routeFromHeaders(headerStore: Headers, fallback: string) {
  const explicitRoute =
    headerStore.get("x-observed-route") ||
    headerStore.get("x-invoke-path") ||
    headerStore.get("next-url");

  if (explicitRoute) return explicitRoute.split("?")[0] || fallback;

  const referer = headerStore.get("referer");
  if (!referer) return fallback;

  try {
    return new URL(referer).pathname || fallback;
  } catch {
    return fallback;
  }
}

export function writeStructuredLog(log: StructuredLog) {
  const line = JSON.stringify({
    ...log,
    timestamp: log.timestamp ?? new Date().toISOString()
  });

  if (log.level === "error") {
    console.error(line);
    return;
  }

  if (log.level === "warn") {
    console.warn(line);
    return;
  }

  console.info(line);
}

function dependencyOperation(method: string) {
  switch (method.toUpperCase()) {
    case "GET":
      return "select";
    case "POST":
      return "write";
    case "PATCH":
      return "update";
    case "DELETE":
      return "delete";
    default:
      return method.toLowerCase();
  }
}

function supabaseDependencyName(input: RequestInfo | URL, method: string) {
  const rawUrl =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;

  try {
    const pathname = new URL(rawUrl).pathname;
    const segments = pathname.split("/").filter(Boolean);

    if (segments[0] === "rest" && segments[1] === "v1") {
      if (segments[2] === "rpc" && segments[3]) {
        return `supabase.rpc.${segments[3]}`;
      }

      if (segments[2]) {
        return `supabase.${segments[2]}.${dependencyOperation(method)}`;
      }
    }

    if (segments[0] === "auth" && segments[1] === "v1") {
      return `supabase.auth.${segments[2] ?? "request"}`;
    }

    return "supabase.request";
  } catch {
    return "supabase.request";
  }
}

export function createTimedFetch(
  context: TimingContext | (() => TimingContext),
  provider = "supabase"
): typeof fetch {
  return async (input, init) => {
    const activeContext = typeof context === "function" ? context() : context;
    const method =
      init?.method ||
      (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET");
    const name =
      provider === "supabase"
        ? supabaseDependencyName(input, method)
        : `${provider}.request`;
    const startedAt = performance.now();

    try {
      const response = await fetch(input, init);
      const elapsed = durationMs(startedAt);
      const slow = elapsed >= slowDependencyThreshold();

      writeStructuredLog({
        level: slow ? "warn" : response.ok ? "info" : "error",
        type: "dependency_timing",
        name,
        route: activeContext.route,
        method,
        status: response.status,
        duration_ms: elapsed,
        trace_id: activeContext.traceId,
        slow
      });

      return response;
    } catch (error) {
      writeStructuredLog({
        level: "error",
        type: "dependency_timing",
        name,
        route: activeContext.route,
        method,
        duration_ms: durationMs(startedAt),
        trace_id: activeContext.traceId,
        error_name: error instanceof Error ? error.name : "UnknownError"
      });
      throw error;
    }
  };
}
