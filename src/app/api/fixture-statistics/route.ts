import { NextRequest, NextResponse } from "next/server";
import type { FixtureStatisticsApiResponse } from "@/type/footballapi/fixture-statistics";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// In-play statistics; upstream refreshes them every minute.
const REVALIDATE_SECONDS = 120;
const CDN_SECONDS = 60;
const CDN_STALE_SECONDS = 60;

/** GET /api/fixture-statistics?fixture=… */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const fixtureId = requiredIntParam(req.nextUrl.searchParams, "fixture");
  if (fixtureId instanceof NextResponse) return fixtureId;

  try {
    const data = await apiFootball<FixtureStatisticsApiResponse["response"]>(
      "/fixtures/statistics",
      { fixture: fixtureId },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_STALE_SECONDS);
  } catch (error) {
    console.error("Fixture Statistics API Error:", error);
    return uncachedJson(
      {
        error: errorMessage(
          error,
          "Unknown error occurred while fetching fixture statistics"
        ),
      },
      500
    );
  }
}
