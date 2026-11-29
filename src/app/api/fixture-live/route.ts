import { LEAGUE_IDS } from "@/data/league-ids";
import type { FixtureResponseItem } from "@/type/footballapi/fixture";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

// Live scores and statuses change constantly; upstream refreshes them every 15 seconds.
const REVALIDATE_SECONDS = 60;
const CDN_SECONDS = 30;

/**
 * GET /api/fixture-live
 * Fixtures currently in play in the tracked leagues (LEAGUE_IDS joined by "-"). Events are
 * included in the upstream response. Takes no query parameters.
 * On an upstream failure it still answers 200 with an empty list (and the reason in `errors`)
 * so the UI shows "no live matches" instead of an error.
 */
export async function GET() {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const live = LEAGUE_IDS.join("-");
  const parameters = { live };

  try {
    const data = await apiFootball<FixtureResponseItem[]>(
      "/fixtures",
      { live },
      { revalidate: REVALIDATE_SECONDS }
    );
    const list = Array.isArray(data.response) ? data.response : [];

    return cachedJson(
      {
        get: "fixtures",
        parameters,
        results: list.length,
        errors: [],
        paging: { current: 1, total: 1 },
        response: list,
      },
      CDN_SECONDS,
      CDN_SECONDS
    );
  } catch (error) {
    const message = errorMessage(error, "Fixture live request failed");
    console.warn("Fixture live error:", message);
    return uncachedJson(
      {
        get: "fixtures",
        parameters,
        results: 0,
        errors: [message],
        paging: { current: 1, total: 1 },
        response: [],
      },
      200
    );
  }
}
