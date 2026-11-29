import { NextRequest, NextResponse } from "next/server";
import type { LeaguesApiResponse } from "@/type/footballapi/league";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// League details and season list change a few times a year.
const REVALIDATE_SECONDS = 86400;
const CDN_SECONDS = 86400;

/** GET /api/league?id=… — `response` is the single league (or null). */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const leagueId = requiredIntParam(req.nextUrl.searchParams, "id");
  if (leagueId instanceof NextResponse) return leagueId;

  const parameters = { id: leagueId.toString() };

  try {
    const data = await apiFootball<LeaguesApiResponse["response"]>(
      "/leagues",
      { id: leagueId },
      { revalidate: REVALIDATE_SECONDS }
    );

    if (!Array.isArray(data.response)) {
      throw new Error("Unexpected payload structure");
    }

    // Querying by id, so there is at most one league
    return cachedJson(
      {
        get: "leagues",
        parameters,
        results: data.results,
        errors: [],
        paging: data.paging,
        response: data.response[0] || null,
      },
      CDN_SECONDS,
      CDN_SECONDS
    );
  } catch (error) {
    return uncachedJson(
      {
        get: "leagues",
        parameters,
        results: 0,
        errors: [errorMessage(error)],
        paging: { current: 1, total: 1 },
        response: null,
      },
      500
    );
  }
}
