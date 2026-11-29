import { NextRequest } from "next/server";
import { LEAGUE_IDS } from "@/data/league-ids";
import type { FixtureResponseItem } from "@/type/footballapi/fixture";
import {
  apiFootball,
  ApiFootballError,
  cachedJson,
  dateParam,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  timeZoneParam,
  uncachedJson,
} from "@/lib/api-football";

const DEFAULT_TIMEZONE = "Europe/London";
const REVALIDATE_SECONDS = 300;
const CDN_SECONDS = 300;
// A worldwide fixture day is large; give upstream more time than the default
const TIMEOUT_MS = 30_000;

const TRACKED_LEAGUE_IDS = new Set<number>(LEAGUE_IDS);

/**
 * GET /api/fixture-by-date?date=2020-01-30[&timezone=Europe/London]
 * Single upstream call (fixtures?date=YYYY-MM-DD&timezone=…) returning the whole day
 * worldwide, filtered server-side to LEAGUE_IDS before it is cached (one entry per
 * date + timezone). An unknown timezone falls back to Europe/London.
 * On an upstream failure it still answers 200 with an empty list (and the reason in `errors`)
 * so the UI shows "no matches" instead of an error.
 */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;
  const date = dateParam(search.get("date"));
  if (!date) {
    return uncachedJson(
      { error: "Invalid or missing date. Use YYYY-MM-DD." },
      400
    );
  }
  const timezone = timeZoneParam(search.get("timezone")) ?? DEFAULT_TIMEZONE;

  const parameters = { date, timezone, leagues: [...LEAGUE_IDS] };

  try {
    const fixtures = await apiFootball<FixtureResponseItem[], FixtureResponseItem[]>(
      "/fixtures",
      { date, timezone },
      {
        revalidate: REVALIDATE_SECONDS,
        timeoutMs: TIMEOUT_MS,
        transform: {
          key: `tracked:${LEAGUE_IDS.join("-")}`,
          fn: (data) => {
            if (!Array.isArray(data.response)) {
              throw new ApiFootballError("Unexpected payload structure");
            }
            return data.response.filter((f) =>
              TRACKED_LEAGUE_IDS.has(f.league.id)
            );
          },
        },
      }
    );

    return cachedJson(
      {
        get: "fixtures",
        parameters,
        results: fixtures.length,
        errors: [],
        paging: { current: 1, total: 1 },
        response: fixtures,
      },
      CDN_SECONDS,
      CDN_SECONDS * 2
    );
  } catch (error) {
    // Don't let a transient upstream failure get CDN-cached
    return uncachedJson(
      {
        get: "fixtures",
        parameters,
        results: 0,
        errors: [errorMessage(error)],
        paging: { current: 1, total: 1 },
        response: [],
      },
      200
    );
  }
}
