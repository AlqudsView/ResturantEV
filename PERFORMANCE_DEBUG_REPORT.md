# Performance and Debugging Report

## Project Surface

- Next.js 16.2 App Router with React 19 and TypeScript.
- Supabase Auth, PostgREST, RPCs, and Row Level Security.
- Server Actions are the application API surface.
- There are currently no `app/api/**/route.ts` handlers.
- No Prisma, Stripe, webhook, Claude, or active OpenAI integration was found.

## What Was Added

### Structured request logging

`lib/observability/server-timing.ts` wraps every Server Action and writes one JSON
`api_request` record with:

- action and route
- HTTP method and status
- duration in milliseconds
- trace ID
- error class for unexpected failures

Redirects are treated as successful Next.js control flow instead of application
errors.

`lib/observability/api-timing.ts` provides `withApiTiming()` for future App Router
API handlers. There are no API route files to wrap today.

### Trace propagation

`proxy.ts` accepts an existing `x-request-id` or creates one, forwards it to
Server Components and Server Actions, and returns it in the response.

### Supabase dependency timing

All request-scoped Supabase calls now use a timed custom `fetch`. Logs include:

- sanitized dependency name such as `supabase.employees.select`
- route and method
- response status
- duration in milliseconds
- matching trace ID
- `slow: true` when the configured threshold is exceeded

Request URLs, query values, headers, cookies, request bodies, passwords, tokens,
and service-role keys are never logged.

### Database client lifecycle

- Cookie-aware Supabase SSR clients remain request-scoped because sharing them
  would mix authentication cookies between users.
- The service-role Supabase admin client is now a global singleton. This avoids
  duplicate instances during Next.js development hot reloads.
- The browser client already uses the singleton behavior supplied by
  `@supabase/ssr`.

### Safe performance changes

- Proxy auth refresh uses `getClaims()` instead of loading the full user record.
- Proxy auth work is skipped when the request has no Supabase auth cookie.
- Employee settings and employee-profile lookups run concurrently.
- Evaluation settings and employee lookup run concurrently.
- Evaluation assignment validation runs independent branch, position, question,
  cycle, template, and attempt queries concurrently.
- Question scale and category lookups run concurrently.
- Dashboard compatibility reuses the dashboard's request-scoped Supabase client.
- Admin answer loading and its audit-log write run concurrently.

### Caching

Authenticated admin and employee data was intentionally not cached because it is
private, organization-specific, and frequently mutated.

Long-lived immutable caching was added for `/brand/**` public assets:

`Cache-Control: public, max-age=31536000, immutable`

### Production monitoring

`@vercel/speed-insights` is installed and mounted in the root layout.

Sentry is optional and not installed. To enable it later:

1. Run `npx @sentry/wizard@latest -i nextjs`.
2. Set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN`.
3. For uploaded source maps, set `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and
   `SENTRY_PROJECT` in the deployment environment.
4. Keep the generated Sentry files conditional on DSN availability.

## How to Read Logs

Filter terminal or Vercel logs by `trace_id` to see one action and all of its
Supabase dependencies.

Example action record:

```json
{"level":"info","type":"api_request","route":"/login","action":"loginAction","method":"POST","status":303,"duration_ms":420,"trace_id":"...","timestamp":"..."}
```

Example dependency record:

```json
{"level":"warn","type":"dependency_timing","name":"supabase.profiles.select","route":"/login","method":"GET","status":200,"duration_ms":680,"trace_id":"...","slow":true,"timestamp":"..."}
```

The slow dependency threshold defaults to 500 ms and can be changed with:

```bash
OBSERVABILITY_SLOW_DEPENDENCY_MS=750
```

## What to Check Under Load

- Group `dependency_timing` logs by `name` and compare p50, p95, and p99.
- Watch for repeated auth calls sharing the same `trace_id`.
- Investigate PostgREST selects over 500 ms for missing indexes or excessive row
  counts.
- Watch `getAdminDashboard`, report pages, and evaluation assignment actions,
  which have the largest dependency fan-out.
- Check Supabase database CPU, connection usage, slow query logs, and API latency.
- Compare Vercel function duration with summed dependency time to separate
  database latency from application work.
- Add pagination before organization tables regularly exceed current limits of
  1,000 assignments or 3,000 answer rows.

## Local Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm run build
npm run check:db
```

There is no automated test command in `package.json`.
