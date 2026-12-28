import { backendFetch } from "@/lib/backend-fetch";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  VoteChoice,
  FixtureVoteCreate,
  FixtureVoteResponse,
  FixtureVotesResult,
  FixtureSummary,
  SyncFixturesResponse,
  VoteError,
} from "@/type/fastapi/vote";
import { getVoterId } from "@/lib/voter-id";
import { getAuthHeader } from "./token-storage";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

export type FixtureStatusFilter = "upcoming" | "in_play" | "finished";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Auth cookie (credentials) + optional Bearer; X-Voter-Id when anonymous (ignored when logged in). */
function voteHeaders(includeContentTypeJson = false): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeContentTypeJson) headers["Content-Type"] = "application/json";
  const id = getVoterId();
  if (id) headers["X-Voter-Id"] = id;
  const auth = getAuthHeader();
  if (auth) headers["Authorization"] = auth;
  return headers;
}

function voteFetchInit(includeContentTypeJson = false): RequestInit {
  return {
    headers: voteHeaders(includeContentTypeJson),
    credentials: "include",
  };
}

export class RateLimitError extends Error {
  /** Seconds until the next request slot opens (from Retry-After header). */
  retryAfter: number;
  constructor(retryAfter: number) {
    // Never shown as is — callers check `instanceof RateLimitError` and show their own copy
    super("429: Too many requests");
    this.name = "RateLimitError";
    this.retryAfter = retryAfter;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    if (res.status === 429) {
      const retryAfter = parseInt(res.headers.get("Retry-After") ?? "60", 10);
      throw new RateLimitError(isNaN(retryAfter) ? 60 : retryAfter);
    }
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
 * POST /api/v1/votes
 * Submit a one-time vote. Votes are final — cannot be changed after submission.
 * Logged-in users: auth cookie or Bearer (X-Voter-Id ignored). Anonymous: X-Voter-Id required.
 * 400 if already voted, voting closed, or missing/invalid X-Voter-Id when anonymous.
 */
export async function submitVote(
  payload: FixtureVoteCreate,
): Promise<FixtureVoteResponse> {
  const res = await backendFetch(`${BACKEND_URL}/api/v1/votes`, {
    method: "POST",
    ...voteFetchInit(true),
    body: JSON.stringify(payload),
  });
  return handleResponse<FixtureVoteResponse>(res);
}

/**
 * GET /api/v1/votes/fixtures?day=yesterday|today|tomorrow
 * Public. Returns fixtures + vote percentages for a given day.
 * UI translation:
 * -1 => tomorrow
 *  0 => today
 *  1+ => yesterday (backend supports yesterday/today/tomorrow)
 * Sends credentials + Bearer when present; X-Voter-Id for anonymous so user_vote is filled.
 */
export async function fetchFixtures(
  dateOffset: number = 0,
  statusFilters?: FixtureStatusFilter[],
): Promise<FixtureVotesResult[]> {
  // Backend contract now uses `day=yesterday|today|tomorrow`.
  // We keep the existing `dateOffset` UI API and translate:
  // -1 => tomorrow
  //  0 => today
  //  1+ => yesterday (backend only supports yesterday/today/tomorrow)
  const day: "yesterday" | "today" | "tomorrow" =
    dateOffset === -1 ? "tomorrow" : dateOffset === 0 ? "today" : "yesterday";

  const params = new URLSearchParams({ day });
  if (statusFilters && statusFilters.length > 0) {
    for (const status of statusFilters) params.append("status", status);
  }

  const res = await backendFetch(
    `${BACKEND_URL}/api/v1/votes/fixtures?${params.toString()}`,
    voteFetchInit(),
  );
  return handleResponse<FixtureVotesResult[]>(res);
}

/**
 * GET /api/v1/votes/available?day={today|tomorrow}
 * Public. Returns NS fixtures for the target day.
 * Identity headers populate user_vote so the UI can disable voting for fixtures already voted (votes are final).
 */
export async function fetchAvailableFixtures(
  day: "today" | "tomorrow" = "today",
): Promise<FixtureSummary[]> {
  const res = await backendFetch(`${BACKEND_URL}/api/v1/votes/available?day=${day}`, {
    ...voteFetchInit(),
  });
  return handleResponse<FixtureSummary[]>(res);
}

/**
 * GET /api/v1/votes/:fixture_id
 * Public. Detailed voting results for a single fixture.
 */
export async function fetchFixtureVotes(
  fixtureId: number,
): Promise<FixtureVotesResult> {
  const res = await backendFetch(`${BACKEND_URL}/api/v1/votes/${fixtureId}`, {
    ...voteFetchInit(),
  });
  return handleResponse<FixtureVotesResult>(res);
}

// ---------------------------------------------------------------------------
// React Query hooks
// ---------------------------------------------------------------------------

/**
 * Fixtures with vote percentages for a given day.
 * dateOffset UI contract:
 * -1 => tomorrow
 *  0 => today
 *  1+ => yesterday (backend supports yesterday/today/tomorrow)
 * Today refetches every 3 min for live status updates; yesterday and tomorrow don't change
 * while you look at them, so they are not polled.
 */
export function useFixtures(
  dateOffset: number = 0,
  statusFilters?: FixtureStatusFilter[],
  options: { enabled?: boolean } = {},
) {
  const normalizedStatusFilters = statusFilters
    ? [...statusFilters].sort().join(",")
    : undefined;

  return useQuery<FixtureVotesResult[], VoteError>({
    queryKey: ["votes", "fixtures", dateOffset, normalizedStatusFilters],
    queryFn: () =>
      fetchFixtures(
        dateOffset,
        normalizedStatusFilters
          ? (normalizedStatusFilters.split(",") as FixtureStatusFilter[])
          : undefined,
      ),
    staleTime: 3 * 60 * 1000,
    refetchInterval: dateOffset === 0 ? 3 * 60 * 1000 : false,
    refetchOnWindowFocus: false,
    enabled: options.enabled ?? true,
  });
}

/** Day switches of the vote lists, in calendar order. Offsets as in `useFixtures`. */
export const VOTE_DAYS = [
  { offset: 1, labelKey: "yesterdayLabel" },
  { offset: 0, labelKey: "today" },
  { offset: -1, labelKey: "tomorrow" },
] as const;

export type VoteDayOffset = (typeof VOTE_DAYS)[number]["offset"];

/**
 * Vote list that opens on a day with matches: today, else tomorrow, else yesterday. Most
 * weekdays have none, and the section greeted people with "No fixtures today" while
 * tomorrow's matches were open for voting one tab further. A day the visitor picks stays.
 */
export function useNearestFixtures() {
  const [picked, setDateOffset] = useState<VoteDayOffset | null>(null);
  const today = useFixtures(0);
  const todayIsEmpty = today.data?.length === 0;
  const tomorrow = useFixtures(-1, undefined, {
    enabled: picked === -1 || (picked === null && todayIsEmpty),
  });
  const tomorrowIsEmpty = tomorrow.data?.length === 0;
  const yesterday = useFixtures(1, undefined, {
    enabled:
      picked === 1 || (picked === null && todayIsEmpty && tomorrowIsEmpty),
  });

  let nearest: VoteDayOffset = 0;
  if (todayIsEmpty && !tomorrow.isError) {
    if (!tomorrowIsEmpty) nearest = -1;
    else if (yesterday.data && yesterday.data.length > 0) nearest = 1;
  }

  const dateOffset = picked ?? nearest;
  const { data, isLoading, error, refetch } =
    dateOffset === 0 ? today : dateOffset === -1 ? tomorrow : yesterday;
  return { dateOffset, setDateOffset, data, isLoading, error, refetch };
}

/** @deprecated Use useFixtures(0) instead. */
export function useTodayVotes() {
  return useFixtures(0);
}

/**
 * All NS fixtures for a given day (today or tomorrow).
 * Uses the same identity headers as other vote endpoints so user_vote is set per fixture.
 */
export function useAvailableFixtures(day: "today" | "tomorrow" = "today") {
  return useQuery<FixtureSummary[], VoteError>({
    queryKey: ["votes", "available", day],
    queryFn: () => fetchAvailableFixtures(day),
    staleTime: 3 * 60 * 1000,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });
}

/**
 * Voting results for a single fixture.
 */
export function useFixtureVotes(fixtureId: number | null) {
  return useQuery<FixtureVotesResult, VoteError>({
    queryKey: ["votes", "fixture", fixtureId],
    queryFn: () => fetchFixtureVotes(fixtureId!),
    enabled: fixtureId != null,
    staleTime: 3 * 60 * 1000,
    refetchInterval: 3 * 60 * 1000,
    refetchOnWindowFocus: false,
    // Fixture may not exist in the voting service (404) — avoid noisy retries.
    retry: false,
  });
}

/**
 * Submit a one-time vote (no updates — backend rejects duplicate POST for same identity).
 * Invalidates fixtures, available, and single-fixture queries on success.
 */
export function useSubmitVote() {
  const queryClient = useQueryClient();
  return useMutation<FixtureVoteResponse, Error, FixtureVoteCreate>({
    mutationFn: submitVote,
    // Every vote UI shows its own message next to the buttons (rate limit, voting closed)
    meta: { errorFeedback: "inline" },
    onSuccess: (data) => {
      // Invalidate all date-offset variants of the fixtures results
      queryClient.invalidateQueries({ queryKey: ["votes", "fixtures"] });
      // Invalidate both day variants of the available fixtures list
      queryClient.invalidateQueries({ queryKey: ["votes", "available"] });
      queryClient.invalidateQueries({
        queryKey: ["votes", "fixture", data.fixture_id],
      });
    },
  });
}

/**
 * Convenience hook: submit a vote with a single `vote(fixtureId, choice)` call.
 */
export function useVote() {
  const mutation = useSubmitVote();
  return {
    ...mutation,
    vote: (fixtureId: number, choice: VoteChoice) =>
      mutation.mutateAsync({ fixture_id: fixtureId, vote_choice: choice }),
  };
}

// ---------------------------------------------------------------------------
// Popup API
// ---------------------------------------------------------------------------

/**
 * GET /api/v1/popup/vote-today
 * Returns { show: true } when there are fixtures today AND the user hasn't
 * dismissed the popup since the last 00:30 UTC daily reset.
 */
export async function fetchVoteTodayPopup(): Promise<{ show: boolean }> {
  const res = await backendFetch(
    `${BACKEND_URL}/api/v1/popup/vote-today`,
    voteFetchInit(),
  );
  return handleResponse<{ show: boolean }>(res);
}

/**
 * POST /api/v1/popup/vote-today/dismiss
 * Records the current UTC time as popup_last_seen on the user's account.
 */
export async function dismissVoteTodayPopup(): Promise<{ success: boolean }> {
  const res = await backendFetch(`${BACKEND_URL}/api/v1/popup/vote-today/dismiss`, {
    method: "POST",
    ...voteFetchInit(),
  });
  return handleResponse<{ success: boolean }>(res);
}

/**
 * The endpoint needs an account (401 otherwise) — pass `enabled: false` for signed-out
 * visitors, whose dismissal lives in localStorage instead.
 */
export function useVoteTodayPopup(options?: { enabled?: boolean }) {
  return useQuery<{ show: boolean }, VoteError>({
    queryKey: ["popup", "vote-today"],
    queryFn: fetchVoteTodayPopup,
    enabled: options?.enabled ?? true,
    staleTime: Infinity, // backend is source of truth; invalidated manually at reset
    refetchOnWindowFocus: false,
    refetchOnMount: true,
  });
}

export function useDismissVoteTodayPopup() {
  const queryClient = useQueryClient();
  return useMutation<{ success: boolean }, Error>({
    mutationFn: dismissVoteTodayPopup,
    // Bookkeeping only: if it fails the popup simply shows again next visit
    meta: { errorFeedback: "none" },
    onSuccess: () => {
      // Immediately reflect dismissal in the cache so other hooks see show: false
      queryClient.setQueryData(["popup", "vote-today"], { show: false });
    },
  });
}

// ---------------------------------------------------------------------------
// Admin / dev helper (manual fixture sync)
// ---------------------------------------------------------------------------

/**
 * POST /api/v1/votes/sync
 * Manually trigger a fixture sync from API-Football.
 * Requires the FIXTURE_SECRET_KEY header — for dev/admin use only.
 */
export async function syncFixtures(
  secretKey: string,
): Promise<SyncFixturesResponse> {
  const res = await backendFetch(`${BACKEND_URL}/api/v1/votes/sync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Fixture-Secret": secretKey,
    },
  });
  return handleResponse<SyncFixturesResponse>(res);
}

/**
 * POST /api/v1/votes/sync/tomorrow
 * Same as syncFixtures but for tomorrow's fixtures (dev/admin).
 */
export async function syncTomorrowFixtures(
  secretKey: string,
): Promise<SyncFixturesResponse> {
  const res = await backendFetch(`${BACKEND_URL}/api/v1/votes/sync/tomorrow`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Fixture-Secret": secretKey,
    },
  });
  return handleResponse<SyncFixturesResponse>(res);
}
