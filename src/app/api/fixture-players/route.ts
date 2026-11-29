import { NextRequest, NextResponse } from "next/server";
import type { FixturePlayersApiResponse } from "@/type/footballapi/fixture-players";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// Player ratings and stats per fixture; upstream refreshes them every minute while in play.
const REVALIDATE_SECONDS = 300;
const CDN_SECONDS = 300;
const CDN_STALE_SECONDS = 600;

/** GET /api/fixture-players?fixture=… */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const fixtureId = requiredIntParam(req.nextUrl.searchParams, "fixture");
  if (fixtureId instanceof NextResponse) return fixtureId;

  try {
    const data = await apiFootball<FixturePlayersApiResponse["response"]>(
      "/fixtures/players",
      { fixture: fixtureId },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_STALE_SECONDS);
  } catch (error) {
    console.error("Fixture Players API Error:", error);
    return uncachedJson(
      {
        error: errorMessage(
          error,
          "Unknown error occurred while fetching fixture players"
        ),
      },
      500
    );
  }
}
