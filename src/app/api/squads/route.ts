import { NextRequest } from "next/server";
import type { SquadsApiResponse } from "@/type/footballapi/squads";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  intParam,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

// Squads change with transfers; upstream refreshes them several times a week.
const REVALIDATE_SECONDS = 86400;
const CDN_SECONDS = 86400;

/** GET /api/squads?team=…|player=… (at least one) */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;
  const teamParam = search.get("team");
  const playerParam = search.get("player");

  if (!teamParam && !playerParam) {
    return uncachedJson(
      { error: "Missing required parameter: team or player" },
      400
    );
  }

  const teamId = teamParam ? intParam(teamParam) : null;
  if (teamParam && teamId === null) {
    return uncachedJson(
      { error: "Invalid team parameter. Must be a number." },
      400
    );
  }

  const playerId = playerParam ? intParam(playerParam) : null;
  if (playerParam && playerId === null) {
    return uncachedJson(
      { error: "Invalid player parameter. Must be a number." },
      400
    );
  }

  const parameters = {
    team: teamId ?? undefined,
    player: playerId ?? undefined,
  };

  try {
    const data = await apiFootball<SquadsApiResponse["response"]>(
      "/players/squads",
      { team: teamId, player: playerId },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson(
      {
        get: "players/squads",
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
        get: "players/squads",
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
