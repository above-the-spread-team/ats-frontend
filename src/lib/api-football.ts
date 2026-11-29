import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";

/**
 * Server-side access to API-Football for the route handlers in `src/app/api/*`.
 *
 * Why this exists instead of `fetch(url, { next: { revalidate } })` in every route:
 *
 * 1. API-Football reports quota / rate-limit / plan problems as **HTTP 200** with a non-empty
 *    `errors` field and an empty `response`. Next's fetch cache stores every 200, so one bad
 *    minute upstream used to become "this team has no squad" for the whole TTL (7 days for
 *    squads). Here an upstream failure throws inside `unstable_cache`, which never stores a
 *    rejection and keeps serving the last good entry while it retries in the background.
 * 2. The transform runs before the result is stored, so a route can cache its small filtered
 *    payload instead of the raw upstream body (a worldwide fixture day is too big to cache).
 * 3. One place for the API key, timeout and CDN headers.
 */

const BASE_URL = (
  process.env.FOOTBALL_API_URL ||
  process.env.NEXT_PUBLIC_FOOTBALL_API_URL ||
  "https://v3.football.api-sports.io"
).replace(/\/+$/, "");

const API_KEY =
  process.env.API_SPORTS_KEY ||
  process.env.FOOTBALL_API_KEY ||
  process.env.NEXT_PUBLIC_FOOTBALL_API_KEY ||
  "";

const DEFAULT_TIMEOUT_MS = 15_000;
/** After a failed upstream call, don't try the same request again for this long. */
const FAILURE_BACKOFF_MS = 20_000;

export const MISSING_API_KEY_MESSAGE =
  "Missing API key. Please set API_SPORTS_KEY or FOOTBALL_API_KEY.";

export function hasApiFootballKey(): boolean {
  return API_KEY.length > 0;
}

/** The envelope every API-Football endpoint answers with. */
export interface ApiFootballEnvelope<T = unknown> {
  get: string;
  parameters: Record<string, unknown> | unknown[];
  errors: unknown[] | Record<string, unknown>;
  results: number;
  paging: { current: number; total: number };
  response: T;
}

export class ApiFootballError extends Error {
  /** HTTP status to answer with when a route has nothing better to say. */
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "ApiFootballError";
    this.status = status;
  }
}

export type ApiFootballParams = Record<
  string,
  string | number | null | undefined
>;

function toQuery(params: ApiFootballParams): string {
  const query = new URLSearchParams();
  // Sorted, so the same request always produces the same cache key
  for (const key of Object.keys(params).sort()) {
    const value = params[key];
    if (value === null || value === undefined || value === "") continue;
    query.set(key, String(value));
  }
  return query.toString();
}

/** API-Football sends `[]` when all is well and an object (or filled array) when it is not. */
export function upstreamErrorMessage(errors: unknown): string | null {
  if (!errors) return null;
  if (Array.isArray(errors)) {
    return errors.length > 0 ? errors.map((item) => String(item)).join("; ") : null;
  }
  if (typeof errors === "object") {
    const entries = Object.entries(errors as Record<string, unknown>);
    return entries.length > 0
      ? entries.map(([key, value]) => `${key}: ${String(value)}`).join("; ")
      : null;
  }
  return String(errors);
}

// Per-instance circuit breaker. While an entry is stale every request re-runs the cached
// function in the background; without this a quota outage would turn each page view into
// another upstream call.
const recentFailures = new Map<string, { until: number; error: ApiFootballError }>();

async function requestUpstream<T>(
  path: string,
  query: string,
  timeoutMs: number,
  emptyIsError: boolean
): Promise<ApiFootballEnvelope<T>> {
  const requestKey = `${path}?${query}`;
  const recent = recentFailures.get(requestKey);
  if (recent) {
    if (recent.until > Date.now()) throw recent.error;
    recentFailures.delete(requestKey);
  }

  const fail = (message: string, status = 502): never => {
    const error = new ApiFootballError(message, status);
    recentFailures.set(requestKey, { until: Date.now() + FAILURE_BACKOFF_MS, error });
    if (recentFailures.size > 500) {
      // Bounded: drop the oldest entries (Map keeps insertion order)
      for (const key of recentFailures.keys()) {
        recentFailures.delete(key);
        if (recentFailures.size <= 250) break;
      }
    }
    throw error;
  };

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}${query ? `?${query}` : ""}`, {
      headers: { "x-apisports-key": API_KEY },
      // Caching happens one level up (unstable_cache), after the payload has been checked
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return fail(
      timedOut
        ? `API-Football timed out after ${timeoutMs}ms`
        : `API-Football request failed: ${error instanceof Error ? error.message : String(error)}`,
      timedOut ? 504 : 502
    );
  }

  if (!response.ok) {
    return fail(`API-Football answered ${response.status} ${response.statusText}`);
  }

  let data: ApiFootballEnvelope<T>;
  try {
    data = (await response.json()) as ApiFootballEnvelope<T>;
  } catch {
    return fail("API-Football sent a body that is not JSON");
  }

  if (!data || typeof data !== "object" || data.response === undefined) {
    return fail("Unexpected payload structure");
  }

  const upstreamError = upstreamErrorMessage(data.errors);
  if (upstreamError) return fail(`API-Football error: ${upstreamError}`);

  if (emptyIsError && Array.isArray(data.response) && data.response.length === 0) {
    return fail("API-Football returned an empty response");
  }

  return data;
}

interface ApiFootballOptions<T, R> {
  /** Seconds the result stays fresh in the data cache. */
  revalidate: number;
  timeoutMs?: number;
  /**
   * Treat an empty `response` array as a failure. Only for lookups that cannot legitimately be
   * empty (a tracked league by id) — an empty list is normal for live fixtures, events, etc.
   */
  emptyIsError?: boolean;
  /**
   * Reduce the upstream envelope before it is cached. `key` must change whenever `fn` would
   * produce a different result for the same request.
   */
  transform?: { key: string; fn: (data: ApiFootballEnvelope<T>) => R };
}

/**
 * Cached GET against API-Football. Resolves with the envelope (or the transform's result);
 * rejects with `ApiFootballError` — nothing is cached in that case.
 */
export function apiFootball<T, R = ApiFootballEnvelope<T>>(
  path: string,
  params: ApiFootballParams,
  options: ApiFootballOptions<T, R>
): Promise<R> {
  if (!API_KEY) {
    return Promise.reject(new ApiFootballError(MISSING_API_KEY_MESSAGE, 500));
  }

  const query = toQuery(params);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const emptyIsError = options.emptyIsError ?? false;
  const transform = options.transform;

  const load = unstable_cache(
    async (): Promise<R> => {
      const data = await requestUpstream<T>(path, query, timeoutMs, emptyIsError);
      return transform ? transform.fn(data) : (data as unknown as R);
    },
    [
      "api-football",
      path,
      query,
      emptyIsError ? "non-empty" : "any",
      transform?.key ?? "raw",
    ],
    { revalidate: options.revalidate }
  );

  return load();
}

// ── Route-handler helpers ────────────────────────────────────────────────────

/**
 * JSON for the CDN: `s-maxage` is how long Vercel's edge answers without invoking the function,
 * `stale-while-revalidate` how long it may keep answering while it refreshes in the background.
 */
export function cachedJson(
  body: unknown,
  sMaxAge: number,
  staleWhileRevalidate: number = sMaxAge
): NextResponse {
  return NextResponse.json(body, {
    headers: {
      "Cache-Control": `public, s-maxage=${sMaxAge}, stale-while-revalidate=${staleWhileRevalidate}`,
    },
  });
}

/** JSON that must never be cached (failures, validation errors). */
export function uncachedJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function errorMessage(error: unknown, fallback = "Unknown error"): string {
  return error instanceof Error ? error.message : fallback;
}

// ── Query-parameter validation ───────────────────────────────────────────────
// The proxy is public. Anything a caller can vary becomes a separate upstream request and a
// separate cache entry, so routes accept only the parameters the app uses, in a strict format.

/** Positive integer (ids, seasons, counts) or null. Rejects "12abc", "1e3", negatives. */
export function intParam(value: string | null, max = 2_147_483_647): number | null {
  if (!value || !/^\d{1,10}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= max ? parsed : null;
}

/** `YYYY-MM-DD` that is a real calendar date, or null. */
export function dateParam(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    ? value
    : null;
}

const timeZoneValidity = new Map<string, boolean>();

/** IANA time zone the runtime knows (aliases such as Asia/Calcutta included), or null. */
export function timeZoneParam(value: string | null): string | null {
  if (!value || value.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(value)) return null;
  let valid = timeZoneValidity.get(value);
  if (valid === undefined) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      valid = true;
    } catch {
      valid = false;
    }
    if (timeZoneValidity.size < 1000) timeZoneValidity.set(value, valid);
  }
  return valid ? value : null;
}

/** One of `allowed`, or null. */
export function enumParam<T extends string>(
  value: string | null,
  allowed: readonly T[]
): T | null {
  return value !== null && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

/**
 * Required integer parameter for a route handler: the number, or the 400 response to return
 * (`Missing required parameter: <name>` / `Invalid <name> parameter. Must be a number.`).
 *
 *   const fixtureId = requiredIntParam(search, "fixture");
 *   if (fixtureId instanceof NextResponse) return fixtureId;
 */
export function requiredIntParam(
  search: URLSearchParams,
  name: string
): number | NextResponse {
  const raw = search.get(name);
  if (!raw) {
    return uncachedJson({ error: `Missing required parameter: ${name}` }, 400);
  }
  const value = intParam(raw);
  if (value === null) {
    return uncachedJson(
      { error: `Invalid ${name} parameter. Must be a number.` },
      400
    );
  }
  return value;
}
