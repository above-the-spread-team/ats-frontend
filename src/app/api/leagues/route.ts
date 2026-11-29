import { LEAGUE_IDS } from "@/data/league-ids";
import type { LeagueResponseItem } from "@/type/footballapi/league";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

// Each league (with its full "seasons" array) is cached for a day on its own; the
// aggregated response is CDN-cached for an hour.
const LEAGUE_REVALIDATE_SECONDS = 86400;
const CDN_SECONDS = 3600;

/**
 * GET /api/leagues — aggregated leagues for LEAGUE_IDS.
 * If any league fails, answers 200 with the leagues that loaded and one `errors` entry per
 * failed league ("League 39: …"), uncached so a partial list never sticks at the CDN.
 */
export async function GET() {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  // No season: leagues?id=X returns every season available for the league.
  // Sequential, so a cold cache doesn't burst the upstream rate limit. An empty response is
  // treated as a failure (a tracked league always exists), so it is never cached.
  const leagues: LeagueResponseItem[] = [];
  const errors: string[] = [];

  for (const leagueId of LEAGUE_IDS) {
    try {
      const data = await apiFootball<LeagueResponseItem[]>(
        "/leagues",
        { id: leagueId },
        { revalidate: LEAGUE_REVALIDATE_SECONDS, emptyIsError: true }
      );
      if (!Array.isArray(data.response)) {
        throw new Error("Unexpected payload structure");
      }
      leagues.push(...data.response);
    } catch (error) {
      errors.push(`League ${leagueId}: ${errorMessage(error)}`);
    }
  }

  const body = {
    get: "leagues",
    parameters: { id: LEAGUE_IDS.join(",") },
    results: leagues.length,
    errors,
    paging: { current: 1, total: 1 },
    response: leagues,
  };

  return errors.length > 0
    ? uncachedJson(body, 200)
    : cachedJson(body, CDN_SECONDS, CDN_SECONDS * 2);
}
