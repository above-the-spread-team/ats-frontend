import { NextRequest, NextResponse } from "next/server";
import type { TeamStatisticsApiResponse } from "@/type/footballapi/team-statistics";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// Season statistics move only when the team plays.
const REVALIDATE_SECONDS = 21600;
const CDN_SECONDS = 21600;

/** GET /api/team-statistics?league=…&season=…&team=… */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;

  const leagueId = requiredIntParam(search, "league");
  if (leagueId instanceof NextResponse) return leagueId;

  const season = requiredIntParam(search, "season");
  if (season instanceof NextResponse) return season;

  const teamId = requiredIntParam(search, "team");
  if (teamId instanceof NextResponse) return teamId;

  const parameters = { league: leagueId, season, team: teamId };

  try {
    const data = await apiFootball<TeamStatisticsApiResponse["response"]>(
      "/teams/statistics",
      { league: leagueId, season, team: teamId },
      { revalidate: REVALIDATE_SECONDS }
    );

    if (!data.response) {
      throw new Error("Unexpected payload structure");
    }

    return cachedJson(
      {
        get: "teams/statistics",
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
        get: "teams/statistics",
        parameters,
        results: 0,
        errors: [errorMessage(error)],
        paging: { current: 1, total: 1 },
        response: null,
      },
      500
    );
  }
}
