import { NextRequest, NextResponse } from "next/server";
import type { LeadersApiResponse } from "@/type/footballapi/leader";
import {
  apiFootball,
  cachedJson,
  enumParam,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

const VALID_TYPES = [
  "topscorers",
  "topassists",
  "topyellowcards",
  "topredcards",
] as const;

// Leaderboards move only when matches finish.
const REVALIDATE_SECONDS = 21600;
const CDN_SECONDS = 21600;

/**
 * GET /api/leaders?type=topscorers|topassists|topyellowcards|topredcards&league=…&season=…
 * Proxies /players/{type}.
 */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;

  const typeParam = search.get("type");
  if (!typeParam) {
    return uncachedJson({ error: "Missing required parameter: type" }, 400);
  }
  const type = enumParam(typeParam, VALID_TYPES);
  if (type === null) {
    return uncachedJson(
      {
        error: `Invalid type parameter. Must be one of: ${VALID_TYPES.join(", ")}`,
      },
      400
    );
  }

  const leagueId = requiredIntParam(search, "league");
  if (leagueId instanceof NextResponse) return leagueId;

  const season = requiredIntParam(search, "season");
  if (season instanceof NextResponse) return season;

  const parameters = { league: leagueId, season };

  try {
    const data = await apiFootball<LeadersApiResponse["response"]>(
      `/players/${type}`,
      { league: leagueId, season },
      { revalidate: REVALIDATE_SECONDS }
    );

    if (!Array.isArray(data.response)) {
      throw new Error("Unexpected payload structure");
    }

    return cachedJson(
      {
        get: data.get,
        parameters,
        results: data.results,
        errors: [],
        paging: data.paging,
        response: data.response,
      },
      CDN_SECONDS,
      CDN_SECONDS
    );
  } catch (error) {
    return uncachedJson(
      {
        get: `players/${type}` as LeadersApiResponse["get"],
        parameters,
        results: 0,
        errors: [errorMessage(error)],
        paging: { current: 1, total: 1 },
        response: [],
      },
      500
    );
  }
}
