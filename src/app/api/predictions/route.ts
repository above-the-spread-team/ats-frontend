import { NextRequest, NextResponse } from "next/server";
import type { PredictionsApiResponse } from "@/type/footballapi/predictions";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// Upstream recommends one call per hour while in progress, one per day otherwise.
const REVALIDATE_SECONDS = 3600;
const CDN_SECONDS = 3600;
const CDN_STALE_SECONDS = 3600;

/** GET /api/predictions?fixture=… */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const fixtureId = requiredIntParam(req.nextUrl.searchParams, "fixture");
  if (fixtureId instanceof NextResponse) return fixtureId;

  try {
    const data = await apiFootball<PredictionsApiResponse["response"]>(
      "/predictions",
      { fixture: fixtureId },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_STALE_SECONDS);
  } catch (error) {
    console.error("Predictions API Error:", error);
    return uncachedJson(
      {
        error: errorMessage(
          error,
          "Unknown error occurred while fetching predictions"
        ),
      },
      500
    );
  }
}
