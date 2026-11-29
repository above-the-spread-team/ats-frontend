import {
  apiFootball,
  cachedJson,
  errorMessage,
  hasApiFootballKey,
  MISSING_API_KEY_MESSAGE,
  uncachedJson,
} from "@/lib/api-football";

// The timezone list rarely changes.
const REVALIDATE_SECONDS = 86400;
const CDN_SECONDS = 86400;

export interface TimezoneApiResponse {
  get: string;
  parameters: Record<string, never>;
  errors: string[] | Record<string, unknown>;
  results: number;
  paging: { current: number; total: number };
  response: string[];
}

/**
 * GET /api/timezone
 * Proxies Football API timezone list: https://v3.football.api-sports.io/timezone
 * Returns array of IANA timezone strings (e.g. "Africa/Abidjan", "Asia/Taipei").
 */
export async function GET() {
  if (!hasApiFootballKey()) {
    return uncachedJson({ error: MISSING_API_KEY_MESSAGE }, 500);
  }

  try {
    const data = await apiFootball<TimezoneApiResponse["response"]>(
      "/timezone",
      {},
      { revalidate: REVALIDATE_SECONDS }
    );

    return cachedJson({ ...data, errors: [] }, CDN_SECONDS, CDN_SECONDS);
  } catch (error) {
    return uncachedJson(
      { error: errorMessage(error, "Timezone request failed") },
      500
    );
  }
}
