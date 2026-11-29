import { backendFetch } from "@/lib/backend-fetch";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { User, AuthError } from "@/type/fastapi/user";
import { getAuthHeader, clearStoredToken, storeToken } from "./token-storage";
import { isRetryableError } from "@/lib/http-error";
import { resetSessionQueries } from "@/lib/session-queries";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

/**
 * Note: We use HttpOnly cookies set by the backend for security.
 * HttpOnly cookies cannot be read by JavaScript, so we don't store tokens
 * in localStorage. Authentication is checked via API calls.
 */

export interface ExchangeTokenResponse {
  token: string;
  user: User;
}

/**
 * Exchange a short-lived OAuth code for a JWT.
 * Called on the /auth/callback page after Google OAuth redirects back.
 * Safari blocks SameSite=None cookies, so the backend embeds a one-time code
 * in the redirect URL (?code=...) and we POST it here to receive the JWT in
 * the response body — same storage path as email/password login.
 * The code expires in 30 seconds and is one-time use.
 */
export async function exchangeOAuthCode(
  code: string,
): Promise<ExchangeTokenResponse> {
  const response = await backendFetch(`${BACKEND_URL}/api/auth/exchange-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", // also receives the cookie if browser allows it
    body: JSON.stringify({ code }),
  });

  if (!response.ok) {
    const error: AuthError = await response.json().catch(() => ({
      detail: "Failed to complete authentication",
    }));
    throw new Error(error.detail || "Failed to complete authentication");
  }

  const data: ExchangeTokenResponse = await response.json();
  // Store token for Safari (and any browser that prefers the Authorization header)
  storeToken(data.token);
  return data;
}

/**
 * Check if user is authenticated by attempting to fetch user data
 * Since HttpOnly cookies can't be read by JavaScript, we check auth status
 * by making a lightweight API call or checking React Query cache
 */
export async function checkAuthStatus(): Promise<boolean> {
  try {
    // Get auth header for Safari compatibility (falls back to cookies if not available)
    const authHeader = getAuthHeader();
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };
    if (authHeader) {
      headers["Authorization"] = authHeader;
    }

    const response = await backendFetch(`${BACKEND_URL}/api/auth/me`, {
      method: "GET",
      credentials: "include", // Include HttpOnly cookies (for non-Safari browsers)
      headers,
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Synchronous check for authentication status
 * Since HttpOnly cookies can't be read by JavaScript, this is an optimistic check
 * For accurate status, components should use useCurrentUser() hook
 * This function is kept for backward compatibility but always returns true
 * Actual authentication is checked via API calls
 */
export function isAuthenticated(): boolean {
  // Since HttpOnly cookies can't be read, we can't check synchronously
  // Components should use useCurrentUser() hook which handles this properly
  // This returns true optimistically - actual check happens via API
  return true;
}

/**
 * Initiate Google OAuth login
 * Redirects to backend which then redirects to Google
 */
export function initiateGoogleLogin(): void {
  window.location.href = `${BACKEND_URL}/api/auth/google/login`;
}

/**
 * Get current authenticated user
 * Backend reads token from HttpOnly cookie or Authorization header
 * For Safari compatibility, we send token in Authorization header if available
 * Backend falls back to cookies if no Authorization header is present
 */
export async function getCurrentUser(): Promise<User> {
  // Get auth header for Safari compatibility (falls back to cookies if not available)
  const authHeader = getAuthHeader();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (authHeader) {
    headers["Authorization"] = authHeader;
  }

  const response = await backendFetch(`${BACKEND_URL}/api/auth/me`, {
    method: "GET",
    headers,
    credentials: "include", // Sends HttpOnly cookie automatically (for non-Safari browsers)
  });

  if (!response.ok) {
    if (response.status === 401) {
      // The stored token only exists as the Safari stand-in for the HttpOnly cookie. Once the
      // backend rejects the session it must go: otherwise every later request keeps sending
      // a dead token, and "is there a token?" checks keep treating the visitor as signed in.
      clearStoredToken();
      throw new Error("401: Not authenticated");
    }
    const error: AuthError = await response.json().catch(() => ({
      detail: "Failed to get user information",
    }));
    if (response.status === 403) {
      // Deactivated account or unverified email: not a usable session either
      clearStoredToken();
      throw new Error(`403: ${error.detail || "Account is not active"}`);
    }
    throw new Error(error.detail || "Failed to get user information");
  }

  const user: User = await response.json();

  // An unverified account cannot do anything (every authenticated endpoint answers 403),
  // so it must not count as "signed in" — the header would show an account whose every
  // action fails. Older backends still answer 200 here for such accounts.
  if (user.email_verified === false) {
    await discardUnverifiedSession();
    throw new Error("403: Email not verified");
  }

  return user;
}

/** Drop the token and the cookie of a session that belongs to an unverified account. */
export async function discardUnverifiedSession(): Promise<void> {
  clearStoredToken();
  try {
    await backendFetch(`${BACKEND_URL}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // Best effort: the cookie simply stays until it expires
  }
}

/**
 * Logout user
 * Backend clears the HttpOnly cookie on logout
 */
export async function logout(): Promise<void> {
  try {
    const response = await backendFetch(`${BACKEND_URL}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
    });

    if (!response.ok) {
      console.warn(
        "Logout response not OK:",
        response.status,
        response.statusText,
      );
    }
  } catch (error) {
    console.error("Logout error:", error);
  } finally {
    clearStoredToken();
  }
}

/**
 * React Query hook to get current authenticated user
 * Since we use HttpOnly cookies, we always attempt to fetch
 * The backend will return 401 if not authenticated
 */
export function useCurrentUser(options?: { enabled?: boolean }) {
  return useQuery<User>({
    queryKey: ["currentUser"],
    queryFn: getCurrentUser,
    enabled: options?.enabled !== false, // Default to true, but can be disabled
    // "Not signed in" (401/403) is an answer, not a failure — only retry real outages, once
    retry: (failureCount, error) =>
      isRetryableError(error) && failureCount < 1,
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    // When query fails with 401, clear the data immediately
    // This ensures UI updates immediately after logout
    throwOnError: false, // Don't throw, just return error state
    // Refetch on window focus to catch logout from other tabs
    refetchOnWindowFocus: true,
    refetchOnMount: false,
    // "Signed out" is stored as an error (401). Without this, every component that mounts
    // later and asks who the user is (second header, comment box, popup) repeated the
    // request and collected another 401. Sign-in resets the query explicitly.
    retryOnMount: false,
  });
}

/**
 * React Query mutation hook for logout
 */
export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    // The caller navigates to /login either way; nothing useful to say on failure
    meta: { errorFeedback: "none" },
    // onSettled, not onSuccess: the local token is gone whatever the server answered, so
    // nothing the previous account fetched may stay on screen or in the cache.
    onSettled: async () => {
      await queryClient.cancelQueries();
      // Show "signed out" immediately instead of waiting for the refetch to come back 401
      queryClient.setQueryData(["currentUser"], undefined);
      resetSessionQueries(queryClient);
    },
  });
}
