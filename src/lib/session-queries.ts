import type { QueryClient } from "@tanstack/react-query";

/**
 * First key segment of queries whose data is identical for every visitor (API-Football data
 * and the tag catalogue). Everything else may carry something personal — `user_reaction`,
 * `follower_status`, "your rank", notifications — so it is forgotten whenever the identity
 * changes. Deliberately a list of what is safe to KEEP: a new query that nobody registers
 * here is reset by default instead of leaking into the next account.
 */
const SHARED_QUERY_ROOTS = new Set([
  "fixtures-by-date",
  "fixtures-live",
  "fixtures-next-last",
  "fixture",
  "fixture-events",
  "fixture-lineups",
  "fixture-statistics",
  "fixture-players",
  "odds",
  "standings",
  "football",
  "tags",
]);

/**
 * Call on sign-in, sign-out and account switch. Resets every identity-dependent query:
 * cached data is dropped and whatever is on screen refetches as the new identity.
 *
 * `keepCurrentUser`: the caller has just written the fresh user into the cache itself.
 */
export function resetSessionQueries(
  queryClient: QueryClient,
  options: { keepCurrentUser?: boolean } = {},
): void {
  void queryClient.resetQueries({
    predicate: (query) => {
      const root = String(query.queryKey[0]);
      if (options.keepCurrentUser && root === "currentUser") return false;
      return !SHARED_QUERY_ROOTS.has(root);
    },
  });
}
