import { NextRequest, NextResponse } from "next/server";
import type { LineupsApiResponse } from "@/type/footballapi/lineups";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// Lineups appear 20-40 minutes before kick-off and rarely change after that.
const REVALIDATE_SECONDS = 600;
const CDN_SECONDS = 300;
const CDN_STALE_SECONDS = 600;

/** GET /api/lineups?fixture=… */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const fixtureId = requiredIntParam(req.nextUrl.searchParams, "fixture");
  if (fixtureId instanceof NextResponse) return fixtureId;

  try {
    const data = await apiFootball<LineupsApiResponse["response"]>(
      "/fixtures/lineups",
      { fixture: fixtureId },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_STALE_SECONDS);
  } catch (error) {
    console.error("Lineups API Error:", error);
    return uncachedJson(
      {
        error: errorMessage(
          error,
          "Unknown error occurred while fetching lineups data"
        ),
      },
      500
    );
  }
}
