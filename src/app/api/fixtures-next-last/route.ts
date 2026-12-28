import { NextRequest } from "next/server";
import type { FixtureResponseItem } from "@/type/footballapi/fixture";
import { FIXTURE_STATUS_MAP } from "@/data/fixture-status";
import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  intParam,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

const REVALIDATE_SECONDS = 300;
/**
 * Kick-off lists hardly change, and the home page asks for one per league: at five minutes they
 * alone would use a third of the daily API-Football quota (7,500 requests). Callers leave out
 * matches that have started since.
 */
const NEXT_REVALIDATE_SECONDS = 3600;
const CDN_SECONDS = 300;
const TIMEOUT_MS = 30_000;
const DEFAULT_COUNT = 15;
/** Larger counts are clamped; the app asks for at most 20. */
const MAX_COUNT = 20;

/**
 * GET /api/fixtures-next-last?next=…|last=…[&league=…][&status=…]
 * Exactly one of next / last (default next=15, clamped to 20). status accepts one or more
 * API-Football short codes joined by "-", e.g. FT-AET-PEN.
 */
export async function GET(req: NextRequest) {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  const search = req.nextUrl.searchParams;
  const nextParam = search.get("next");
  const lastParam = search.get("last");

  // Only one of next or last should be provided
  if (nextParam && lastParam) {
    return uncachedJson(
      { error: "Cannot use both 'next' and 'last' parameters. Use only one." },
      400
    );
  }

  const params: { next?: number; last?: number; league?: number; status?: string } =
    {};

  if (nextParam) {
    const next = intParam(nextParam);
    if (next === null || next < 1) {
      return uncachedJson(
        { error: "Invalid 'next' parameter. Must be a positive number." },
        400
      );
    }
    params.next = Math.min(next, MAX_COUNT);
  } else if (lastParam) {
    const last = intParam(lastParam);
    if (last === null || last < 1) {
      return uncachedJson(
        { error: "Invalid 'last' parameter. Must be a positive number." },
        400
      );
    }
    params.last = Math.min(last, MAX_COUNT);
  } else {
    params.next = DEFAULT_COUNT;
  }

  const leagueParam = search.get("league");
  if (leagueParam) {
    const league = intParam(leagueParam);
    if (league === null || league < 1) {
      return uncachedJson(
        { error: "Invalid 'league' parameter. Must be a positive number." },
        400
      );
    }
    params.league = league;
  }

  // Status filter (e.g. FT-AET-PEN): known short codes only
  const statusParam = search.get("status");
  if (statusParam) {
    const codes = statusParam.split("-");
    if (
      codes.length > Object.keys(FIXTURE_STATUS_MAP).length ||
      !codes.every((code) => Object.hasOwn(FIXTURE_STATUS_MAP, code))
    ) {
      return uncachedJson(
        {
          error:
            "Invalid 'status' parameter. Use short codes joined by '-', e.g. FT-AET-PEN.",
        },
        400
      );
    }
    params.status = statusParam;
  }

  try {
    const data = await apiFootball<FixtureResponseItem[]>("/fixtures", params, {
      revalidate: params.next ? NEXT_REVALIDATE_SECONDS : REVALIDATE_SECONDS,
      timeoutMs: TIMEOUT_MS,
    });

    if (!Array.isArray(data.response)) {
      throw new Error("Unexpected payload structure");
    }

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_SECONDS * 2);
  } catch (error) {
    return uncachedJson({ error: errorMessage(error) }, 500);
  }
}
