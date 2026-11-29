import { NextRequest } from "next/server";
import type { OddsApiResponse } from "@/type/footballapi/odds";
import {
  apiFootball,
  cachedJson,
  dateParam,
  errorMessage,
  hasApiFootballKey,
  intParam,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

const DEFAULT_TIMEZONE = "Europe/London";
// Pre-match odds; upstream updates them every 3 hours.
const REVALIDATE_SECONDS = 10800;
const CDN_SECONDS = 10800;
const CDN_STALE_SECONDS = 21600;
const TIMEOUT_MS = 30_000;

/**
 * GET /api/odds?fixture=…[&league=…][&date=YYYY-MM-DD][&bookmaker=…][&bet=…]
 * Always the first page, in Europe/London. A malformed fixture / league / date answers 400
 * (dropping a filter would return unrelated odds); a malformed bookmaker / bet is ignored.
 */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;

  const fixture = intParam(search.get("fixture"));
  const league = intParam(search.get("league"));
  const date = dateParam(search.get("date"));

  if (search.get("fixture") && fixture === null) {
    return uncachedJson(
      { error: "Invalid fixture parameter. Must be a number." },
      400
    );
  }
  if (search.get("league") && league === null) {
    return uncachedJson(
      { error: "Invalid league parameter. Must be a number." },
      400
    );
  }
  if (search.get("date") && date === null) {
    return uncachedJson(
      { error: "Invalid date parameter. Use YYYY-MM-DD." },
      400
    );
  }

  try {
    const data = await apiFootball<OddsApiResponse["response"]>(
      "/odds",
      {
        fixture,
        league,
        date,
        bookmaker: intParam(search.get("bookmaker")),
        bet: intParam(search.get("bet")),
        timezone: DEFAULT_TIMEZONE,
        page: 1,
      },
      { revalidate: REVALIDATE_SECONDS, timeoutMs: TIMEOUT_MS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_STALE_SECONDS);
  } catch (error) {
    console.error("Odds API Error:", error);
    return uncachedJson(
      {
        error: errorMessage(error, "Unknown error occurred while fetching odds"),
      },
      500
    );
  }
}
