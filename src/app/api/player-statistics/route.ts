import { NextRequest } from "next/server";
import type { PlayerStatisticsApiResponse } from "@/type/footballapi/player-statistics";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  intParam,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

// A player's season statistics move only when they play.
const REVALIDATE_SECONDS = 86400;
const CDN_SECONDS = 86400;

/** GET /api/player-statistics?id=…&season=… — proxies /players. */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;

  if (!search.get("id")) {
    return uncachedJson({ error: "Player ID (id) is required" }, 400);
  }
  const playerId = intParam(search.get("id"));
  if (playerId === null) {
    return uncachedJson(
      { error: "Invalid id parameter. Must be a number." },
      400
    );
  }

  if (!search.get("season")) {
    return uncachedJson({ error: "Season is required" }, 400);
  }
  const season = intParam(search.get("season"));
  if (season === null) {
    return uncachedJson(
      { error: "Invalid season parameter. Must be a number." },
      400
    );
  }

  try {
    const data = await apiFootball<PlayerStatisticsApiResponse["response"]>(
      "/players",
      { id: playerId, season },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_SECONDS);
  } catch (error) {
    console.error("Error fetching player statistics:", error);
    return uncachedJson(
      { error: `Failed to fetch player statistics: ${errorMessage(error)}` },
      500
    );
  }
}
