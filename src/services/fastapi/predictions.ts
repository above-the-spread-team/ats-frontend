import { backendFetch } from "@/lib/backend-fetch";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type {
  UserPredictionStats,
  PredictionHistoryResponse,
  LeaderboardResponse,
  MonthlyWinnerResponse,
  LeaderboardTimeRange,
  PredictionError,
} from "@/type/fastapi/predictions";
import { getAuthHeader } from "./token-storage";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function authFetchInit(): RequestInit {
  const headers: Record<string, string> = {};
  const auth = getAuthHeader();
  if (auth) headers["Authorization"] = auth;
  return { headers, credentials: "include" };
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail =
      typeof body?.detail === "string" ? body.detail : `HTTP ${res.status}`;
    throw new Error(detail);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// API functions
// ---------------------------------------------------------------------------

/**
 * GET /api/v1/predictions/users/{userId}
 * Returns public prediction stats for any user by their ID.
 */
export async function fetchUserStats(userId: number): Promise<UserPredictionStats> {
  const res = await backendFetch(`${BACKEND_URL}/api/v1/predictions/users/${userId}`, authFetchInit());
  return handleResponse<UserPredictionStats>(res);
}

/** The most the backend returns at once. */
export const HISTORY_PAGE_SIZE = 100;

/**
 * GET /api/v1/predictions/users/{userId}/history?page=&page_size=
 * Settled predictions of any user, newest match first.
 */
export async function fetchPredictionHistory(
  userId: number,
  page: number,
): Promise<PredictionHistoryResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(HISTORY_PAGE_SIZE),
  });
  const res = await backendFetch(
    `${BACKEND_URL}/api/v1/predictions/users/${userId}/history?${params.toString()}`,
    authFetchInit(),
  );
  return handleResponse<PredictionHistoryResponse>(res);
}

/**
 * GET /api/v1/leaderboard?period=
 * Returns the top 10 predictors and the authenticated user's current rank.
 * period: "overall" (default) | "monthly" | "last_month"
 */
export async function fetchLeaderboard(
  timeRange?: LeaderboardTimeRange,
): Promise<LeaderboardResponse> {
  const params = timeRange ? `?period=${timeRange}` : "";
  const res = await fetch(
    `${BACKEND_URL}/api/v1/leaderboard${params}`,
    authFetchInit(),
  );
  return handleResponse<LeaderboardResponse>(res);
}

/**
 * GET /api/v1/leaderboard/winners
 * Returns all past monthly #1 winners, most recent first.
 */
export async function fetchLeaderboardWinners(): Promise<MonthlyWinnerResponse[]> {
  const res = await fetch(
    `${BACKEND_URL}/api/v1/leaderboard/winners`,
    authFetchInit(),
  );
  return handleResponse<MonthlyWinnerResponse[]>(res);
}

// ---------------------------------------------------------------------------
// React Query hooks
// ---------------------------------------------------------------------------

/**
 * Settled predictions of a user, newest first. One page is enough for the form strip and the
 * per-league figures, so the profile header and the list share this query.
 */
export function usePredictionHistory(userId: number) {
  return useInfiniteQuery({
    queryKey: ["predictions", "user", userId, "history"],
    queryFn: ({ pageParam }) => fetchPredictionHistory(userId, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last: PredictionHistoryResponse) =>
      last.page < last.total_pages ? last.page + 1 : undefined,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

/**
 * Leaderboard with top 10 predictors and the authenticated user's rank.
 * Omit timeRange to get the backend's default, which is all-time.
 */
export function useLeaderboard(
  timeRange?: LeaderboardTimeRange,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery<LeaderboardResponse, PredictionError>({
    queryKey: ["leaderboard", timeRange ?? "default"],
    queryFn: () => fetchLeaderboard(timeRange),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled,
  });
}

/**
 * This month's leaderboard, or the all-time one while nobody has the 15 settled predictions the
 * month needs (the start of every month, and quiet months). `period` says which one it is.
 */
export function useCurrentLeaderboard() {
  const monthly = useLeaderboard("monthly");
  const monthIsEmpty = monthly.data?.top_10.length === 0;
  const overall = useLeaderboard("overall", { enabled: monthIsEmpty });
  const { data, isLoading, refetch } = monthIsEmpty ? overall : monthly;
  return {
    data,
    isLoading,
    refetch,
    period: monthIsEmpty ? ("overall" as const) : ("monthly" as const),
  };
}

/**
 * Public prediction stats for any user by ID.
 */
export function useUserStats(userId: number) {
  return useQuery<UserPredictionStats, PredictionError>({
    queryKey: ["predictions", "user", userId, "stats"],
    queryFn: () => fetchUserStats(userId),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

/**
 * All past monthly #1 winners, most recent first.
 */
export function useLeaderboardWinners() {
  return useQuery<MonthlyWinnerResponse[], PredictionError>({
    queryKey: ["leaderboard", "winners"],
    queryFn: fetchLeaderboardWinners,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
