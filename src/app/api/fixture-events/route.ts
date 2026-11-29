import { NextRequest, NextResponse } from "next/server";
import type { FixtureEventsApiResponse } from "@/type/footballapi/fixture-events";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// Events arrive during the match; upstream refreshes them every 15 seconds.
const REVALIDATE_SECONDS = 60;
const CDN_SECONDS = 30;
const CDN_STALE_SECONDS = 30;

/** GET /api/fixture-events?fixture=… */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const fixtureId = requiredIntParam(req.nextUrl.searchParams, "fixture");
  if (fixtureId instanceof NextResponse) return fixtureId;

  try {
    const data = await apiFootball<FixtureEventsApiResponse["response"]>(
      "/fixtures/events",
      { fixture: fixtureId },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_STALE_SECONDS);
  } catch (error) {
    console.error("Fixture Events API Error:", error);
    return uncachedJson(
      {
        error: errorMessage(
          error,
          "Unknown error occurred while fetching fixture events"
        ),
      },
      500
    );
  }
}
