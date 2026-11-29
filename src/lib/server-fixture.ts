import type { FixtureResponseItem } from "@/type/footballapi/fixture";
import {
  apiFootball,
  ApiFootballError,
  hasApiFootballKey,
} from "@/lib/api-football";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

/**
 * Fixture by API-Football id, for server-rendered match pages. Same path, params and options
 * as src/app/api/fixture-by-id/route.ts, so both share one data-cache entry — all locales and
 * the client hook cost one upstream call per minute.
 *
 * `status`: 200 found · 404 no such fixture (upstream answered with an empty list) ·
 * 502/504 upstream problem (quota, bad key, timeout) · 0 missing key or unexpected error.
 * Don't 404 on anything but 404.
 */
export async function serverFetchFixture(
  fixtureId: number
): Promise<{ fixture: FixtureResponseItem | null; status: number }> {
  if (!hasApiFootballKey()) return { fixture: null, status: 0 };

  try {
    const data = await apiFootball<FixtureResponseItem[]>(
      "/fixtures",
      { id: fixtureId },
      { revalidate: 60 }
    );
    const fixture = Array.isArray(data.response) ? (data.response[0] ?? null) : null;
    return fixture ? { fixture, status: 200 } : { fixture: null, status: 404 };
  } catch (error) {
    if (error instanceof ApiFootballError) {
      return { fixture: null, status: error.status };
    }
    return { fixture: null, status: 0 };
  }
}

export interface FixtureSitemapItem {
  fixture_id: number;
  home_team: string;
  away_team: string;
  league_name: string | null;
  match_date: string;
  status: string;
  updated_at: string;
}

/** Backend's rolling window of synced fixtures — the sitemap source (no API-Football quota). */
export async function serverFetchFixturesSitemap(): Promise<FixtureSitemapItem[]> {
  try {
    const response = await fetch(`${BACKEND_URL}/api/v1/fixtures/sitemap`, {
      headers: { "Content-Type": "application/json" },
      next: { revalidate: 3600 },
    });
    if (!response.ok) return [];
    return (await response.json()) as FixtureSitemapItem[];
  } catch {
    return [];
  }
}
