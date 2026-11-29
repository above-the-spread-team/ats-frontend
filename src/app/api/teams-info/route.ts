import { NextRequest, NextResponse } from "next/server";
import type { TeamsApiResponse } from "@/type/footballapi/teams-info";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// A league's team list only changes between seasons; upstream refreshes it daily.
const REVALIDATE_SECONDS = 86400;
const CDN_SECONDS = 86400;

/** GET /api/teams-info?league=…&season=… */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;

  const leagueId = requiredIntParam(search, "league");
  if (leagueId instanceof NextResponse) return leagueId;

  const season = requiredIntParam(search, "season");
  if (season instanceof NextResponse) return season;

  const parameters = { league: leagueId, season };

  try {
    const data = await apiFootball<TeamsApiResponse["response"]>(
      "/teams",
      { league: leagueId, season },
      { revalidate: REVALIDATE_SECONDS }
    );

    if (!Array.isArray(data.response)) {
      throw new Error("Unexpected payload structure");
    }

    return cachedJson(
      {
        get: "teams",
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
        get: "teams",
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
