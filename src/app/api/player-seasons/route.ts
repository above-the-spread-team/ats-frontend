import { NextRequest, NextResponse } from "next/server";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// The seasons a player has data for grow once a year.
const REVALIDATE_SECONDS = 604800;
const CDN_SECONDS = 86400;

/** GET /api/player-seasons?player=… — `response` is a list of season years. */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const playerId = requiredIntParam(req.nextUrl.searchParams, "player");
  if (playerId instanceof NextResponse) return playerId;

  try {
    const data = await apiFootball<number[]>(
      "/players/seasons",
      { player: playerId },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_SECONDS);
  } catch (error) {
    console.error("Error fetching player seasons:", error);
    return uncachedJson(
      { error: `Failed to fetch player seasons: ${errorMessage(error)}` },
      500
    );
  }
}
