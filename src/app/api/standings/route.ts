import { NextRequest } from "next/server";
import type { StandingsApiResponse } from "@/type/footballapi/standing";
import { calculateSeason } from "@/lib/utils";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  intParam,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

// Standings move only when matches finish; upstream refreshes them hourly.
const REVALIDATE_SECONDS = 1800;

/** GET /api/standings?league=39[&season=2026][&team=33] */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;

  if (!search.get("league")) {
    return uncachedJson({ error: "Missing required parameter: league" }, 400);
  }
  const leagueId = intParam(search.get("league"));
  if (leagueId === null) {
    return uncachedJson(
      { error: "Invalid league parameter. Must be a number." },
      400
    );
  }

  // Defaults to the league's configured season
  const season = intParam(search.get("season")) ?? calculateSeason(leagueId);
  const teamId = intParam(search.get("team"));

  const parameters = { league: leagueId, season, team: teamId ?? undefined };

  try {
    const data = await apiFootball<StandingsApiResponse["response"]>(
      "/standings",
      { league: leagueId, season, team: teamId },
      { revalidate: REVALIDATE_SECONDS }
    );

    if (!Array.isArray(data.response)) {
      throw new Error("Unexpected payload structure");
    }

    return cachedJson(
      {
        get: "standings",
        parameters,
        results: data.results,
        errors: [],
        paging: data.paging,
        response: data.response,
      },
      REVALIDATE_SECONDS,
      REVALIDATE_SECONDS * 2
    );
  } catch (error) {
    return uncachedJson(
      {
        get: "standings",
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
