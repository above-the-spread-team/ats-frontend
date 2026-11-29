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

/**
 * A service-layer error worded by us rather than by the server. `message` stays English (logs,
 * the status checks above); `messageKey` names a `common.errors.*` string, so the UI can show
 * it in the reader's language.
 */
export class LocalizedError extends Error {
  readonly messageKey: string;
  constructor(message: string, messageKey: string) {
    super(message);
    this.messageKey = messageKey;
  }
}

/** `useTranslations("common")` — typed loosely so this file stays free of React. */
type CommonTranslator = (key: string) => string;

/**
 * Sentences the backend sends for everyday account errors, mapped to `common.errors.*`. The
 * API answers in English only; without this, the first thing a Chinese or Japanese visitor
 * reads after mistyping a password is an English sentence. Anything not listed here is shown
 * as the server sent it.
 */
const KNOWN_SERVER_MESSAGES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^invalid email or password/i, "invalidCredentials"],
  [/^email already registered/i, "emailTaken"],
  [/^username already taken/i, "usernameTaken"],
  [/^user account is inactive/i, "accountInactive"],
  // "Invalid or expired reset token", "Reset token has expired", "… has already been used"
  [/\breset token\b/i, "resetLinkInvalid"],
];

/** The `common.errors.*` key for a sentence the backend is known to send, or null. */
export function knownServerMessageKey(error: unknown): string | null {
  const message = messageOf(error).trim();
  for (const [pattern, key] of KNOWN_SERVER_MESSAGES) {
    if (pattern.test(message)) return key;
  }
  return null;
}

/**
 * The text to show for a failed request — the rules of the global mutation toast, for the
 * places that render the error themselves: rate limit and our own wording in the reader's
 * language, a generic failure as `fallback`, a server explanation as sent.
 */
export function userErrorMessage(
  error: unknown,
  t: CommonTranslator,
  fallback: string,
): string {
  if (isRateLimitError(error)) return t("errors.rateLimited");
  if (error instanceof LocalizedError) return t(`errors.${error.messageKey}`);
  if (!(error instanceof Error) || isGenericFailureMessage(error)) return fallback;
  const knownKey = knownServerMessageKey(error);
  if (knownKey) return t(`errors.${knownKey}`);
  return error.message;
}
