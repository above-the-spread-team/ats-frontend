import { NextRequest, NextResponse } from "next/server";
import type { FixtureResponseItem } from "@/type/footballapi/fixture";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// Must stay identical to serverFetchFixture (src/lib/server-fixture.ts): same path, params and
// options, so the match page and this route share one data-cache entry.
const REVALIDATE_SECONDS = 60;
const CDN_SECONDS = 30;

/**
 * GET /api/fixture-by-id?id=…
 * An unknown id answers 200 with an empty `response`.
 */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const fixtureId = requiredIntParam(req.nextUrl.searchParams, "id");
  if (fixtureId instanceof NextResponse) return fixtureId;

  try {
    const data = await apiFootball<FixtureResponseItem[]>(
      "/fixtures",
      { id: fixtureId },
      { revalidate: REVALIDATE_SECONDS }
    );

    if (!Array.isArray(data.response)) {
      throw new Error("Unexpected payload structure");
    }

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_SECONDS);
  } catch (error) {
    console.error("Fixture by ID API Error:", error);
    return uncachedJson(
      {
        error: errorMessage(
          error,
          "Unknown error occurred while fetching fixture"
        ),
      },
      500
    );
  }
}
