import { NextRequest, NextResponse } from "next/server";
import type { TeamSeasonsApiResponse } from "@/type/footballapi/team-seasons";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  requiredIntParam,
  uncachedJson,
} from "@/lib/api-football";

// The list of seasons a team has data for grows once a year.
const REVALIDATE_SECONDS = 86400;
const CDN_SECONDS = 86400;

/** GET /api/team-seasons?team=… */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const teamId = requiredIntParam(req.nextUrl.searchParams, "team");
  if (teamId instanceof NextResponse) return teamId;

  const parameters = { team: String(teamId) };

  try {
    const data = await apiFootball<TeamSeasonsApiResponse["response"]>(
      "/teams/seasons",
      { team: teamId },
      { revalidate: REVALIDATE_SECONDS }
    );

    if (!Array.isArray(data.response)) {
      throw new Error("Unexpected payload structure");
    }

    return cachedJson(
      {
        get: "teams/seasons",
        parameters,
        errors: [],
        results: data.response.length,
        paging: data.paging ?? { current: 1, total: 1 },
        response: data.response,
      },
      CDN_SECONDS,
      CDN_SECONDS
    );
  } catch (error) {
    return uncachedJson(
      {
        get: "teams/seasons",
        parameters,
        results: 0,
        errors: [errorMessage(error)],
        paging: { current: 1, total: 1 },
        response: [],
      },
      500
    );
  }
}
