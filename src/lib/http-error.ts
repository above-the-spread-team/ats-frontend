/**
 * Classifying errors thrown by the service layer.
 *
 * The fetch wrappers in `src/services/**` throw plain `Error`s. The status is recoverable from
 * the message: either a leading code ("401: Not authenticated"), a trailing one
 * ("Failed to load fixtures (502)"), or a well-known phrase. Keeping the parsing in one place
 * means callers stop writing `error.message.includes("401")` by hand.
 */

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : "";
}

/** HTTP status carried by a service-layer error, or null when it has none. */
export function httpStatusOf(error: unknown): number | null {
  if (error && typeof error === "object") {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number" && status >= 100 && status <= 599) return status;
  }
  const message = messageOf(error);
  const leading = message.match(/^\s*([1-5]\d{2})\b/);
  if (leading) return Number(leading[1]);
  const trailing = message.match(/\(([1-5]\d{2})\)\s*$/);
  if (trailing) return Number(trailing[1]);
  if (/not authenticated|unauthori[sz]ed/i.test(message)) return 401;
  if (/rate[ _]?limit|too many requests/i.test(message)) return 429;
  return null;
}

/** The session is missing or no longer valid — the user has to sign in. */
export function isAuthError(error: unknown): boolean {
  return httpStatusOf(error) === 401;
}

export function isRateLimitError(error: unknown): boolean {
  return (
    httpStatusOf(error) === 429 ||
    (error instanceof Error && error.name === "RateLimitError")
  );
}

/**
 * A 4xx is the server telling us the request itself is wrong (signed out, forbidden, missing,
 * invalid, throttled); repeating it only repeats the answer. Network failures and 5xx are
 * worth another attempt.
 */
export function isRetryableError(error: unknown): boolean {
  const status = httpStatusOf(error);
  return status === null || status >= 500;
}

/** True when the message is one of our own generic fallbacks rather than a server explanation. */
export function isGenericFailureMessage(error: unknown): boolean {
  const message = messageOf(error).trim();
  return (
    message.length === 0 ||
    /^failed to\b/i.test(message) ||
    /^(load failed|network ?error|networkerror|typeerror)/i.test(message) ||
    /failed to fetch/i.test(message) ||
    /^[1-5]\d{2}\b/.test(message)
  );
}
