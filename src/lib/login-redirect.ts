import { routing } from "@/i18n/routing";

/**
 * "Sign in, then come back." Actions that need an account used to push the visitor to
 * `/login` and afterwards drop them on the home page — the article they wanted to comment on
 * or the post they wanted to like was gone.
 */

const NEXT_PARAM = "next";
const STORAGE_KEY = "ats:login-next";

/** Auth screens are never a place to return to. */
const AUTH_PATHS = /^\/(login|register|forgot-pwd|reset-pwd|email-verify|auth)(\/|$|\?)/;

/** Path without the locale prefix, as `@/i18n/navigation` expects it. */
function stripLocale(pathname: string): string {
  for (const locale of routing.locales) {
    if (pathname === `/${locale}`) return "/";
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  }
  return pathname;
}

/**
 * Accept only an in-app path. Anything else (absolute URLs, `//evil.example`, backslash
 * tricks) would turn the login page into an open redirect.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return null;
  if (/[\u0000-\u001f]/.test(raw)) return null;
  const path = stripLocale(raw);
  if (path === "/" || AUTH_PATHS.test(path)) return null;
  return path;
}

/** The page the visitor is on right now, in the form `safeNextPath` accepts. */
function currentPath(): string | null {
  if (typeof window === "undefined") return null;
  return safeNextPath(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  );
}

/** `/login?next=…` pointing back at the current page (or at `next` when given). */
export function loginHref(next?: string | null): string {
  const target = next === undefined ? currentPath() : safeNextPath(next);
  return target ? `/login?${NEXT_PARAM}=${encodeURIComponent(target)}` : "/login";
}

/** The other auth page (login ↔ register) with the current `?next=` carried along. */
export function authHrefWithNext(path: "/login" | "/register"): string {
  const next = nextPathFromLocation();
  return next === "/"
    ? path
    : `${path}?${NEXT_PARAM}=${encodeURIComponent(next)}`;
}

/** Where to go after a successful sign-in: the `next` of the current URL, else home. */
export function nextPathFromLocation(): string {
  if (typeof window === "undefined") return "/";
  const fromQuery = safeNextPath(
    new URLSearchParams(window.location.search).get(NEXT_PARAM),
  );
  return fromQuery ?? "/";
}

/**
 * Google sign-in leaves the site and comes back on /auth/callback, so the target has to
 * survive a full round trip. sessionStorage is per tab and gone when the tab closes.
 */
export function rememberNextPath(): void {
  if (typeof window === "undefined") return;
  try {
    const next = nextPathFromLocation();
    if (next === "/") sessionStorage.removeItem(STORAGE_KEY);
    else sessionStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage unavailable (private mode): fall back to the home page
  }
}

export function consumeRememberedNextPath(): string {
  if (typeof window === "undefined") return "/";
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    return safeNextPath(stored) ?? "/";
  } catch {
    return "/";
  }
}
