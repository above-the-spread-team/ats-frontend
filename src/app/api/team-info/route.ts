import { NextRequest, NextResponse } from "next/server";
import type { TeamsApiResponse } from "@/type/footballapi/teams-info";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// Team details (name, logo, venue) rarely change; upstream refreshes them daily.
const REVALIDATE_SECONDS = 86400;
const CDN_SECONDS = 86400;

/** GET /api/team-info?id=… — `response` is the single team (or null). */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const teamId = requiredIntParam(req.nextUrl.searchParams, "id");
  if (teamId instanceof NextResponse) return teamId;

  const parameters = { id: teamId };

  try {
    const data = await apiFootball<TeamsApiResponse["response"]>(
      "/teams",
      { id: teamId },
      { revalidate: REVALIDATE_SECONDS }
    );

    if (!Array.isArray(data.response)) {
      throw new Error("Unexpected payload structure");
    }

    // Querying by id, so there is at most one team
    return cachedJson(
      {
        get: "teams",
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
        get: "teams",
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
