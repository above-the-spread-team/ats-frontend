import { NextRequest } from "next/server";
import type { HeadToHeadApiResponse } from "@/type/footballapi/headtohead";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  intParam,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

// Past meetings only change when the two teams play each other.
const REVALIDATE_SECONDS = 21600;
const CDN_SECONDS = 21600;
/** Larger values are clamped; the app asks for the last 10. */
const MAX_LAST = 20;

/**
 * GET /api/headtohead?h2h=teamId1-teamId2[&last=10]
 * `last` is clamped to 20; an invalid `last` is ignored (all meetings).
 */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;
  const h2hParam = search.get("h2h");
  if (!h2hParam) {
    return uncachedJson(
      { error: "Missing required parameter: h2h (format: teamId1-teamId2)" },
      400
    );
  }

  const h2hMatch = h2hParam.match(/^(\d+)-(\d+)$/);
  const team1 = h2hMatch ? intParam(h2hMatch[1]) : null;
  const team2 = h2hMatch ? intParam(h2hMatch[2]) : null;
  if (team1 === null || team2 === null) {
    return uncachedJson(
      { error: "Invalid h2h parameter format. Expected format: teamId1-teamId2" },
      400
    );
  }

  const last = intParam(search.get("last"));

  try {
    const data = await apiFootball<HeadToHeadApiResponse["response"]>(
      "/fixtures/headtohead",
      {
        h2h: `${team1}-${team2}`,
        last: last !== null && last >= 1 ? Math.min(last, MAX_LAST) : undefined,
      },
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_SECONDS);
  } catch (error) {
    console.error("Head-to-Head API Error:", error);
    return uncachedJson(
      {
        error: errorMessage(
          error,
          "Unknown error occurred while fetching head-to-head data"
        ),
      },
      500
    );
  }
}
